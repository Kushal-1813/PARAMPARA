const mongoose = require('mongoose');
const { ProjectTask, TASK_STATUSES } = require('../models/ProjectTask');
const { ProjectIssue } = require('../models/ProjectIssue');
const { Project } = require('../models/Project');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const {
  canUserAccessProject,
  isAssignedOutgoing,
  isAssignedIncoming,
} = require('../middleware/projectAccess');
const { validateTaskInput } = require('../validators/handoverValidators');
const {
  isGeminiConfigured,
  generateGeminiContent,
  safeParseJsonFromText,
} = require('../services/geminiService');
const { logActivity } = require('../services/activityLogService');

const listTasks = asyncHandler(async (req, res) => {
  const { projectId, status, weekNumber } = req.query;
  if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
    throw new AppError('A valid projectId query parameter is required.', 400, 'INVALID_ID');
  }

  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');

  const filter = { project: project._id };
  if (status && TASK_STATUSES.includes(status)) filter.status = status;
  if (weekNumber !== undefined && weekNumber !== '') {
    const wk = Number(weekNumber);
    if (Number.isInteger(wk) && wk >= 1 && wk <= 52) filter.weekNumber = wk;
  }

  const tasks = await ProjectTask.find(filter)
    .populate('assignedTo', 'name email role')
    .populate('createdBy', 'name email role')
    .sort({ weekNumber: 1, createdAt: 1 });

  return sendSuccess(res, {
    message: 'Tasks loaded successfully.',
    data: { tasks },
  });
});

const createTask = asyncHandler(async (req, res) => {
  const projectId = req.body.project;
  if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
    throw new AppError('A valid project identifier is required.', 400, 'INVALID_ID');
  }

  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');

  const allowed =
    req.user.role === 'admin' ||
    isAssignedOutgoing(project, req.user) ||
    isAssignedIncoming(project, req.user);
  if (!allowed) {
    throw new AppError('You do not have permission to add tasks to this project.', 403, 'FORBIDDEN');
  }

  const { errors, data } = validateTaskInput(req.body);
  if (errors.length > 0) {
    throw new AppError('Please fix the task fields.', 400, 'VALIDATION_ERROR', errors);
  }

  const task = await ProjectTask.create({
    ...data,
    project: project._id,
    handover: mongoose.Types.ObjectId.isValid(req.body.handover) ? req.body.handover : null,
    createdBy: req.user._id,
    completedAt: data.status === 'completed' ? new Date() : null,
  });

  await logActivity({
    actor: req.user._id,
    project: project._id,
    entityType: 'task',
    entityId: task._id,
    action: 'TASK_CREATED',
    summary: `${req.user.name} added ${task.status} task "${task.title}".`,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Task created successfully.',
    data: { task },
  });
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await ProjectTask.findById(req.params.id);
  if (!task) throw new AppError('Task not found.', 404, 'TASK_NOT_FOUND');

  const project = await Project.findById(task.project);
  if (!canUserAccessProject(project, req.user)) {
    throw new AppError('You are not authorised to update this task.', 403, 'FORBIDDEN');
  }

  const { errors, data } = validateTaskInput(req.body, { isUpdate: true });
  if (errors.length > 0) {
    throw new AppError('Please fix the task fields.', 400, 'VALIDATION_ERROR', errors);
  }

  Object.assign(task, data);
  if (data.status === 'completed' && !task.completedAt) {
    task.completedAt = new Date();
  } else if (data.status && data.status !== 'completed') {
    task.completedAt = null;
  }

  await task.save();
  return sendSuccess(res, {
    message: 'Task updated successfully.',
    data: { task },
  });
});

const deleteTask = asyncHandler(async (req, res) => {
  const task = await ProjectTask.findById(req.params.id);
  if (!task) throw new AppError('Task not found.', 404, 'TASK_NOT_FOUND');

  const project = await Project.findById(task.project);
  const allowed =
    req.user.role === 'admin' ||
    isAssignedOutgoing(project, req.user) ||
    isAssignedIncoming(project, req.user);
  if (!allowed) {
    throw new AppError('Only an Administrator or assigned project member can delete tasks.', 403, 'FORBIDDEN');
  }

  await ProjectTask.deleteOne({ _id: task._id });
  return sendSuccess(res, {
    message: 'Task deleted successfully.',
    data: null,
  });
});

const suggestWeeklyTasks = asyncHandler(async (req, res) => {
  const { projectId, weekNumber } = req.body;
  const wk = Number(weekNumber);

  if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
    throw new AppError('A valid projectId is required.', 400, 'INVALID_ID');
  }
  if (!Number.isInteger(wk) || wk < 1 || wk > 52) {
    throw new AppError('Valid weekNumber (1–52) is required.', 400, 'VALIDATION_ERROR');
  }

  const project = await Project.findById(projectId).lean();
  if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');

  if (!isGeminiConfigured()) {
    throw new AppError(
      'Gemini AI is not configured. Add GEMINI_API_KEY in server/.env to generate weekly task suggestions.',
      503,
      'AI_NOT_CONFIGURED'
    );
  }

  const [allTasks, openIssues] = await Promise.all([
    ProjectTask.find({ project: project._id }).sort({ weekNumber: 1, createdAt: 1 }).lean(),
    ProjectIssue.find({ project: project._id, status: { $ne: 'resolved' } }).lean(),
  ]);

  const completedPrev = allTasks.filter((t) => t.status === 'completed');
  const pendingPrev = allTasks.filter((t) => t.status !== 'completed');

  const context = [
    `Project: ${project.title} (${project.code})`,
    `Domain: ${project.domain || 'software'} | Current Completion: ${project.progress ?? 0}%`,
    `Summary: ${project.description}`,
    project.technologies?.length ? `Tech/Tools: ${project.technologies.join(', ')}` : '',
    project.codeDescription ? `Code/Build Guide:\n${project.codeDescription.slice(0, 1800)}` : '',
    project.upgradeIdeas?.length
      ? `Proposed Enhancements:\n${project.upgradeIdeas.map((u, i) => `${i + 1}. ${u}`).join('\n')}`
      : '',
    openIssues.length
      ? `Open Issues:\n${openIssues.map((i) => `- [${i.severity}] ${i.title}: ${i.description}`).join('\n')}`
      : '',
    completedPrev.length
      ? `Previously Completed Tasks:\n${completedPrev.map((t) => `- (Week ${t.weekNumber || '?'}) ${t.title}`).join('\n')}`
      : 'Previously Completed Tasks: None logged yet.',
    pendingPrev.length
      ? `Currently Pending Tasks:\n${pendingPrev.map((t) => `- (Week ${t.weekNumber || '?'}) ${t.title}`).join('\n')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const systemInstruction = `You are a senior engineering mentor for PARAMPARA.
Generate 4 practical, concrete, non-duplicate tasks for **Week ${wk}** based on the project's current completion %, previously completed tasks, pending tasks, open issues, and proposed enhancements.
Do NOT repeat tasks that are already completed or already listed as pending.
Return strictly valid JSON:
{
  "summary": "One short sentence explaining the focus for Week ${wk}.",
  "suggestions": [
    {
      "title": "Short actionable task title (5–12 words)",
      "description": "One concise sentence on what to do and verify.",
      "priority": "low | medium | high | critical"
    }
  ]
}`;

  const { text, model } = await generateGeminiContent({
    systemInstruction,
    prompt: context,
    jsonMode: true,
  });

  const parsed = safeParseJsonFromText(text);
  const validPriorities = new Set(['low', 'medium', 'high', 'critical']);
  const suggestions = (Array.isArray(parsed.suggestions) ? parsed.suggestions : [])
    .filter((s) => s && typeof s.title === 'string' && s.title.trim())
    .slice(0, 5)
    .map((s) => ({
      title: s.title.trim().slice(0, 140),
      description: typeof s.description === 'string' ? s.description.trim().slice(0, 300) : '',
      priority: validPriorities.has(s.priority) ? s.priority : 'medium',
    }));

  return sendSuccess(res, {
    message: `Generated ${suggestions.length} AI suggestions for Week ${wk}.`,
    data: {
      weekNumber: wk,
      model,
      summary: typeof parsed.summary === 'string' ? parsed.summary.trim() : '',
      suggestions,
    },
  });
});

module.exports = { listTasks, createTask, updateTask, deleteTask, suggestWeeklyTasks };
