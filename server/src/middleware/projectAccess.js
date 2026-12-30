const mongoose = require('mongoose');
const { Project } = require('../models/Project');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

function extractId(ref) {
  if (!ref) return null;
  if (typeof ref === 'string') return ref;
  if (ref._id) return ref._id.toString();
  return ref.toString();
}

function isAssignedOutgoing(project, user) {
  if (!project || !user) return false;
  return extractId(project.outgoingDeveloper) === extractId(user._id || user.id);
}

function isAssignedIncoming(project, user) {
  if (!project || !user) return false;
  return extractId(project.incomingDeveloper) === extractId(user._id || user.id);
}

function isProjectMember(project, user) {
  if (!project || !user || !Array.isArray(project.members)) return false;
  const uid = extractId(user._id || user.id);
  return project.members.some((m) => extractId(m.user) === uid);
}

function canUserAccessProject(project, user) {
  if (!project || !user) return false;
  if (user.role === 'admin') return true;
  if (extractId(project.createdBy) === extractId(user._id || user.id)) return true;
  if (isAssignedOutgoing(project, user)) return true;
  if (isAssignedIncoming(project, user)) return true;
  return isProjectMember(project, user);
}

function buildAccessibleProjectFilter(_user) {
  // All signed-in users can browse previously built projects in the shared library.
  // Edit, handover, and delete actions remain strictly restricted per role & assignment.
  return {};
}

/**
 * Loads the project identified by req.params[paramName] or req.query.projectId / req.body.project
 * and verifies that req.user is authorised to access it.
 */
function requireProjectAccess(source = 'params', key = 'id') {
  return asyncHandler(async (req, _res, next) => {
    const projectId =
      source === 'params'
        ? req.params[key]
        : source === 'query'
          ? req.query[key]
          : req.body[key];

    if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
      throw new AppError(`Invalid or missing project identifier.`, 400, 'INVALID_ID');
    }

    const project = await Project.findById(projectId);
    if (!project) {
      throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
    }

    if (!canUserAccessProject(project, req.user)) {
      throw new AppError('You are not authorised to access this project.', 403, 'FORBIDDEN');
    }

    req.project = project;
    next();
  });
}

module.exports = {
  extractId,
  isAssignedOutgoing,
  isAssignedIncoming,
  isProjectMember,
  canUserAccessProject,
  buildAccessibleProjectFilter,
  requireProjectAccess,
};
