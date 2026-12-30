const mongoose = require('mongoose');
const { ActivityLog, ENTITY_TYPES } = require('../models/ActivityLog');
const { Project } = require('../models/Project');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { buildAccessibleProjectFilter } = require('../middleware/projectAccess');

const listActivities = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const entityType = typeof req.query.entityType === 'string' ? req.query.entityType.trim() : '';
  const projectId = typeof req.query.projectId === 'string' ? req.query.projectId.trim() : '';

  const filters = [];

  if (req.user.role !== 'admin') {
    const accessibleProjects = await Project.find(buildAccessibleProjectFilter(req.user)).select('_id');
    const accessibleIds = accessibleProjects.map((p) => p._id);
    filters.push({
      $or: [{ project: { $in: accessibleIds } }, { actor: req.user._id }],
    });
  }

  if (entityType && ENTITY_TYPES.includes(entityType)) {
    filters.push({ entityType });
  }

  if (projectId) {
    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      throw new AppError('Invalid projectId query parameter.', 400, 'INVALID_ID');
    }
    filters.push({ project: projectId });
  }

  const queryFilter =
    filters.length === 0 ? {} : filters.length === 1 ? filters[0] : { $and: filters };

  const [activities, total] = await Promise.all([
    ActivityLog.find(queryFilter)
      .populate('actor', 'name email role')
      .populate('project', 'title code')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    ActivityLog.countDocuments(queryFilter),
  ]);

  return sendSuccess(res, {
    message: 'Activity timeline loaded.',
    data: { activities },
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  });
});

module.exports = { listActivities };
