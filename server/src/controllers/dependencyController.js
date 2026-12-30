const mongoose = require('mongoose');
const { Dependency, RELATIONSHIP_TYPES } = require('../models/Dependency');
const { ProjectModule } = require('../models/ProjectModule');
const { Project } = require('../models/Project');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { canUserAccessProject, isAssignedOutgoing } = require('../middleware/projectAccess');
const { logActivity } = require('../services/activityLogService');

const listDependenciesGraph = asyncHandler(async (req, res) => {
  const { projectId } = req.query;
  if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
    throw new AppError('A valid projectId query parameter is required.', 400, 'INVALID_ID');
  }

  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  if (!canUserAccessProject(project, req.user)) {
    throw new AppError('You are not authorised to view dependencies for this project.', 403, 'FORBIDDEN');
  }

  const [modules, dependencies] = await Promise.all([
    ProjectModule.find({ project: project._id })
      .populate('owner', 'name email role')
      .sort({ createdAt: 1 }),
    Dependency.find({ project: project._id })
      .populate('sourceModule', 'name status category')
      .populate('targetModule', 'name status category'),
  ]);

  return sendSuccess(res, {
    message: 'Dependency graph loaded.',
    data: { modules, dependencies },
  });
});

const createDependency = asyncHandler(async (req, res) => {
  const { project: projectId, sourceModule, targetModule, relationshipType, description, isCritical } =
    req.body;

  if (
    !mongoose.Types.ObjectId.isValid(projectId) ||
    !mongoose.Types.ObjectId.isValid(sourceModule) ||
    !mongoose.Types.ObjectId.isValid(targetModule)
  ) {
    throw new AppError('Valid project, sourceModule, and targetModule IDs are required.', 400, 'INVALID_ID');
  }

  if (sourceModule === targetModule) {
    throw new AppError('A module cannot depend on itself.', 400, 'SELF_LOOP');
  }

  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  const allowed = req.user.role === 'admin' || isAssignedOutgoing(project, req.user);
  if (!allowed) {
    throw new AppError('Only an Admin or Outgoing Developer can connect modules.', 403, 'FORBIDDEN');
  }

  const [src, tgt] = await Promise.all([
    ProjectModule.findOne({ _id: sourceModule, project: project._id }),
    ProjectModule.findOne({ _id: targetModule, project: project._id }),
  ]);
  if (!src || !tgt) {
    throw new AppError('Both source and target modules must belong to this project.', 404, 'MODULE_NOT_FOUND');
  }

  const dependency = await Dependency.create({
    project: project._id,
    sourceModule: src._id,
    targetModule: tgt._id,
    relationshipType: RELATIONSHIP_TYPES.includes(relationshipType) ? relationshipType : 'depends_on',
    description: typeof description === 'string' ? description.trim() : '',
    isCritical: Boolean(isCritical),
    createdBy: req.user._id,
  });

  await dependency.populate('sourceModule', 'name status category');
  await dependency.populate('targetModule', 'name status category');

  await logActivity({
    actor: req.user._id,
    project: project._id,
    entityType: 'dependency',
    entityId: dependency._id,
    action: 'DEPENDENCY_CREATED',
    summary: `${req.user.name} connected "${src.name}" → "${tgt.name}".`,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Dependency connection added.',
    data: { dependency },
  });
});

const updateDependency = asyncHandler(async (req, res) => {
  const dependency = await Dependency.findById(req.params.id);
  if (!dependency) throw new AppError('Dependency not found.', 404, 'DEPENDENCY_NOT_FOUND');

  const project = await Project.findById(dependency.project);
  const allowed = req.user.role === 'admin' || isAssignedOutgoing(project, req.user);
  if (!allowed) {
    throw new AppError('Only an Admin or Outgoing Developer can edit dependencies.', 403, 'FORBIDDEN');
  }

  if (req.body.relationshipType && RELATIONSHIP_TYPES.includes(req.body.relationshipType)) {
    dependency.relationshipType = req.body.relationshipType;
  }
  if (req.body.description !== undefined) dependency.description = String(req.body.description).trim();
  if (req.body.isCritical !== undefined) dependency.isCritical = Boolean(req.body.isCritical);

  await dependency.save();
  await dependency.populate('sourceModule', 'name status category');
  await dependency.populate('targetModule', 'name status category');

  return sendSuccess(res, {
    message: 'Dependency updated.',
    data: { dependency },
  });
});

const deleteDependency = asyncHandler(async (req, res) => {
  const dependency = await Dependency.findById(req.params.id);
  if (!dependency) throw new AppError('Dependency not found.', 404, 'DEPENDENCY_NOT_FOUND');

  const project = await Project.findById(dependency.project);
  const allowed = req.user.role === 'admin' || isAssignedOutgoing(project, req.user);
  if (!allowed) {
    throw new AppError('Only an Admin or Outgoing Developer can remove dependencies.', 403, 'FORBIDDEN');
  }

  await Dependency.deleteOne({ _id: dependency._id });
  return sendSuccess(res, {
    message: 'Dependency connection removed.',
    data: null,
  });
});

module.exports = {
  listDependenciesGraph,
  createDependency,
  updateDependency,
  deleteDependency,
};
