const mongoose = require('mongoose');
const { ProjectIssue, ISSUE_STATUSES, ISSUE_SEVERITIES } = require('../models/ProjectIssue');
const { Project } = require('../models/Project');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const {
  canUserAccessProject,
  isAssignedOutgoing,
} = require('../middleware/projectAccess');
const { validateIssueInput } = require('../validators/handoverValidators');
const { logActivity } = require('../services/activityLogService');

const listIssues = asyncHandler(async (req, res) => {
  const { projectId, status, severity } = req.query;
  if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
    throw new AppError('A valid projectId query parameter is required.', 400, 'INVALID_ID');
  }

  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  if (!canUserAccessProject(project, req.user)) {
    throw new AppError('You are not authorised to view issues for this project.', 403, 'FORBIDDEN');
  }

  const filter = { project: project._id };
  if (status && ISSUE_STATUSES.includes(status)) filter.status = status;
  if (severity && ISSUE_SEVERITIES.includes(severity)) filter.severity = severity;

  const issues = await ProjectIssue.find(filter)
    .populate('reportedBy', 'name email role')
    .populate('assignedTo', 'name email role')
    .sort({ createdAt: -1 });

  return sendSuccess(res, {
    message: 'Issues loaded successfully.',
    data: { issues },
  });
});

const createIssue = asyncHandler(async (req, res) => {
  const projectId = req.body.project;
  if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
    throw new AppError('A valid project identifier is required.', 400, 'INVALID_ID');
  }

  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  if (!canUserAccessProject(project, req.user)) {
    throw new AppError('You are not authorised to report issues on this project.', 403, 'FORBIDDEN');
  }

  const { errors, data } = validateIssueInput(req.body);
  if (errors.length > 0) {
    throw new AppError('Please fix the issue fields.', 400, 'VALIDATION_ERROR', errors);
  }

  const issue = await ProjectIssue.create({
    ...data,
    project: project._id,
    handover: mongoose.Types.ObjectId.isValid(req.body.handover) ? req.body.handover : null,
    reportedBy: req.user._id,
  });

  await logActivity({
    actor: req.user._id,
    project: project._id,
    entityType: 'issue',
    entityId: issue._id,
    action: 'ISSUE_DOCUMENTED',
    summary: `${req.user.name} documented ${issue.severity} issue "${issue.title}".`,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Issue documented successfully.',
    data: { issue },
  });
});

const updateIssue = asyncHandler(async (req, res) => {
  const issue = await ProjectIssue.findById(req.params.id);
  if (!issue) throw new AppError('Issue not found.', 404, 'ISSUE_NOT_FOUND');

  const project = await Project.findById(issue.project);
  if (!canUserAccessProject(project, req.user)) {
    throw new AppError('You are not authorised to update this issue.', 403, 'FORBIDDEN');
  }

  const { errors, data } = validateIssueInput(req.body, { isUpdate: true });
  if (errors.length > 0) {
    throw new AppError('Please fix the issue fields.', 400, 'VALIDATION_ERROR', errors);
  }

  Object.assign(issue, data);
  await issue.save();

  return sendSuccess(res, {
    message: 'Issue updated successfully.',
    data: { issue },
  });
});

const deleteIssue = asyncHandler(async (req, res) => {
  const issue = await ProjectIssue.findById(req.params.id);
  if (!issue) throw new AppError('Issue not found.', 404, 'ISSUE_NOT_FOUND');

  const project = await Project.findById(issue.project);
  const allowed = req.user.role === 'admin' || isAssignedOutgoing(project, req.user);
  if (!allowed) {
    throw new AppError('Only an Admin or Outgoing Developer can delete issues.', 403, 'FORBIDDEN');
  }

  await ProjectIssue.deleteOne({ _id: issue._id });
  return sendSuccess(res, {
    message: 'Issue deleted successfully.',
    data: null,
  });
});

module.exports = { listIssues, createIssue, updateIssue, deleteIssue };
