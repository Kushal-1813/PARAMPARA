const { User, USER_ROLES } = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { validateProfileUpdateInput } = require('../validators/authValidators');
const { logActivity } = require('../services/activityLogService');

const listUsers = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const role = typeof req.query.role === 'string' ? req.query.role.trim() : '';

  const filter = {};
  if (role && USER_ROLES.includes(role)) {
    filter.role = role;
  }
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { department: regex }, { jobTitle: regex }];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Users loaded successfully.',
    data: { users: users.map((u) => u.toSafeJSON()) },
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  });
});

const listDevelopers = asyncHandler(async (req, res) => {
  const roleFilter = req.query.role;
  const filter = {
    isActive: true,
    role:
      roleFilter && ['outgoing_dev', 'incoming_dev'].includes(roleFilter)
        ? roleFilter
        : { $in: ['outgoing_dev', 'incoming_dev'] },
  };

  const developers = await User.find(filter).sort({ name: 1 });

  return sendSuccess(res, {
    message: 'Developers loaded successfully.',
    data: { developers: developers.map((d) => d.toSafeJSON()) },
  });
});

const getUserById = asyncHandler(async (req, res) => {
  const targetId = req.params.id;
  if (req.user.role !== 'admin' && req.user._id.toString() !== targetId) {
    throw new AppError('You do not have permission to view this user profile.', 403, 'FORBIDDEN');
  }

  const user = await User.findById(targetId);
  if (!user) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }

  return sendSuccess(res, {
    message: 'User loaded successfully.',
    data: { user: user.toSafeJSON() },
  });
});

const updateMyProfile = asyncHandler(async (req, res) => {
  const { errors, data } = validateProfileUpdateInput(req.body);
  if (errors.length > 0) {
    throw new AppError('Please fix the highlighted profile fields.', 400, 'VALIDATION_ERROR', errors);
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }

  if (data.name !== undefined) user.name = data.name;
  if (data.jobTitle !== undefined) user.jobTitle = data.jobTitle;
  if (data.department !== undefined) user.department = data.department;
  if (data.organization !== undefined) user.organization = data.organization;
  if (data.graduationYear !== undefined) user.graduationYear = data.graduationYear;
  if (data.fieldsOfInterest !== undefined) user.fieldsOfInterest = data.fieldsOfInterest;
  if (data.onboardingCompleted !== undefined) user.onboardingCompleted = data.onboardingCompleted;
  if (data.bio !== undefined) user.bio = data.bio;
  if (data.skills !== undefined) user.skills = data.skills;
  if (data.preferences !== undefined) {
    user.preferences = {
      ...user.preferences.toObject(),
      ...data.preferences,
    };
  }

  await user.save();

  await logActivity({
    actor: user._id,
    entityType: 'user',
    entityId: user._id,
    action: 'PROFILE_UPDATED',
    summary: `${user.name} updated their profile details.`,
  });

  return sendSuccess(res, {
    message: 'Profile updated successfully.',
    data: { user: user.toSafeJSON() },
  });
});

const updateUserRoleOrStatus = asyncHandler(async (req, res) => {
  const { role, isActive } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }

  if (role !== undefined) {
    if (!USER_ROLES.includes(role)) {
      throw new AppError('Invalid role specified.', 400, 'VALIDATION_ERROR');
    }
    user.role = role;
  }

  if (isActive !== undefined) {
    if (typeof isActive !== 'boolean') {
      throw new AppError('isActive must be a boolean.', 400, 'VALIDATION_ERROR');
    }
    if (!isActive && req.user._id.toString() === user._id.toString()) {
      throw new AppError('You cannot deactivate your own admin account.', 400, 'SELF_DEACTIVATE');
    }
    user.isActive = isActive;
  }

  await user.save();

  await logActivity({
    actor: req.user._id,
    entityType: 'user',
    entityId: user._id,
    action: 'USER_ACCESS_UPDATED',
    summary: `${req.user.name} updated role/status for ${user.email}.`,
    metadata: { role: user.role, isActive: user.isActive },
  });

  return sendSuccess(res, {
    message: 'User access updated successfully.',
    data: { user: user.toSafeJSON() },
  });
});

const toggleBookmark = asyncHandler(async (req, res) => {
  const projectId = req.params.projectId;
  const user = await User.findById(req.user._id);
  if (!user) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');

  const existingIds = (user.bookmarkedProjects || []).map((id) => id.toString());
  let bookmarked = false;
  if (existingIds.includes(projectId)) {
    user.bookmarkedProjects = user.bookmarkedProjects.filter(
      (id) => id.toString() !== projectId
    );
    bookmarked = false;
  } else {
    user.bookmarkedProjects.push(projectId);
    bookmarked = true;
  }

  await user.save();

  return sendSuccess(res, {
    message: bookmarked ? 'Project saved to bookmarks.' : 'Project removed from bookmarks.',
    data: {
      bookmarked,
      user: user.toSafeJSON(),
    },
  });
});

module.exports = {
  listUsers,
  listDevelopers,
  getUserById,
  updateMyProfile,
  updateUserRoleOrStatus,
  toggleBookmark,
};
