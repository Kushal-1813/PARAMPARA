const mongoose = require('mongoose');
const { ProjectModule, MODULE_CATEGORIES, MODULE_STATUSES } = require('../models/ProjectModule');
const { Dependency } = require('../models/Dependency');
const { Project } = require('../models/Project');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { canUserAccessProject, isAssignedOutgoing } = require('../middleware/projectAccess');
const { normalizeStringArray } = require('../validators/projectValidators');
const { logActivity } = require('../services/activityLogService');

const listModules = asyncHandler(async (req, res) => {
  const { projectId } = req.query;
  if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
    throw new AppError('A valid projectId query parameter is required.', 400, 'INVALID_ID');
  }

  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  if (!canUserAccessProject(project, req.user)) {
    throw new AppError('You are not authorised to view modules for this project.', 403, 'FORBIDDEN');
  }

  const modules = await ProjectModule.find({ project: project._id })
    .populate('owner', 'name email role')
    .sort({ createdAt: 1 });

  return sendSuccess(res, {
    message: 'Project modules loaded.',
    data: { modules },
  });
});

const createModule = asyncHandler(async (req, res) => {
  const { project: projectId, name, description, category, technologies, owner, status, isCritical, position } =
    req.body;

  if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
    throw new AppError('Valid project identifier is required.', 400, 'INVALID_ID');
  }

  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  const allowed = req.user.role === 'admin' || isAssignedOutgoing(project, req.user);
  if (!allowed) {
    throw new AppError('Only an Admin or Outgoing Developer can modify architecture modules.', 403, 'FORBIDDEN');
  }

  const cleanName = typeof name === 'string' ? name.trim() : '';
  if (cleanName.length < 2) {
    throw new AppError('Module name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
  }

  const count = await ProjectModule.countDocuments({ project: project._id });
  const defaultPos = {
    x: 60 + (count % 3) * 260,
    y: 60 + Math.floor(count / 3) * 160,
  };

  const mod = await ProjectModule.create({
    project: project._id,
    name: cleanName,
    description: typeof description === 'string' ? description.trim() : '',
    category: MODULE_CATEGORIES.includes(category) ? category : 'backend',
    technologies: normalizeStringArray(technologies, 20),
    owner: mongoose.Types.ObjectId.isValid(owner) ? owner : null,
    status: MODULE_STATUSES.includes(status) ? status : 'in_progress',
    isCritical: Boolean(isCritical),
    position:
      position && typeof position.x === 'number' && typeof position.y === 'number'
        ? { x: Math.round(position.x), y: Math.round(position.y) }
        : defaultPos,
  });

  await mod.populate('owner', 'name email role');

  await logActivity({
    actor: req.user._id,
    project: project._id,
    entityType: 'module',
    entityId: mod._id,
    action: 'MODULE_CREATED',
    summary: `${req.user.name} added module "${mod.name}" to architecture map.`,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Module added successfully.',
    data: { module: mod },
  });
});

const updateModule = asyncHandler(async (req, res) => {
  const mod = await ProjectModule.findById(req.params.id);
  if (!mod) throw new AppError('Module not found.', 404, 'MODULE_NOT_FOUND');

  const project = await Project.findById(mod.project);
  const allowed = req.user.role === 'admin' || isAssignedOutgoing(project, req.user);
  if (!allowed) {
    throw new AppError('Only an Admin or Outgoing Developer can update architecture modules.', 403, 'FORBIDDEN');
  }

  if (req.body.name !== undefined) {
    const n = String(req.body.name).trim();
    if (n.length < 2) throw new AppError('Module name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
    mod.name = n;
  }
  if (req.body.description !== undefined) mod.description = String(req.body.description).trim();
  if (req.body.category && MODULE_CATEGORIES.includes(req.body.category)) mod.category = req.body.category;
  if (req.body.status && MODULE_STATUSES.includes(req.body.status)) mod.status = req.body.status;
  if (req.body.technologies !== undefined) mod.technologies = normalizeStringArray(req.body.technologies, 20);
  if (req.body.isCritical !== undefined) mod.isCritical = Boolean(req.body.isCritical);
  if (req.body.owner !== undefined) {
    mod.owner = mongoose.Types.ObjectId.isValid(req.body.owner) ? req.body.owner : null;
  }
  if (
    req.body.position &&
    typeof req.body.position.x === 'number' &&
    typeof req.body.position.y === 'number'
  ) {
    mod.position = {
      x: Math.max(20, Math.round(req.body.position.x)),
      y: Math.max(20, Math.round(req.body.position.y)),
    };
  }

  await mod.save();
  await mod.populate('owner', 'name email role');

  return sendSuccess(res, {
    message: 'Module updated successfully.',
    data: { module: mod },
  });
});

const deleteModule = asyncHandler(async (req, res) => {
  const mod = await ProjectModule.findById(req.params.id);
  if (!mod) throw new AppError('Module not found.', 404, 'MODULE_NOT_FOUND');

  const project = await Project.findById(mod.project);
  const allowed = req.user.role === 'admin' || isAssignedOutgoing(project, req.user);
  if (!allowed) {
    throw new AppError('Only an Admin or Outgoing Developer can delete modules.', 403, 'FORBIDDEN');
  }

  await Promise.all([
    Dependency.deleteMany({
      $or: [{ sourceModule: mod._id }, { targetModule: mod._id }],
    }),
    ProjectModule.deleteOne({ _id: mod._id }),
  ]);

  return sendSuccess(res, {
    message: 'Module and connected dependencies removed.',
    data: null,
  });
});

module.exports = { listModules, createModule, updateModule, deleteModule };
