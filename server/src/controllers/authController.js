const { User } = require('../models/User');
const { env } = require('../config/env');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { signAuthToken, getCookieOptions } = require('../middleware/authMiddleware');
const {
  validateRegisterInput,
  validateLoginInput,
  validateChangePasswordInput,
} = require('../validators/authValidators');
const { logActivity } = require('../services/activityLogService');

const register = asyncHandler(async (req, res) => {
  const { errors, data } = validateRegisterInput(req.body);
  if (errors.length > 0) {
    throw new AppError('Please fix the highlighted registration fields.', 400, 'VALIDATION_ERROR', errors);
  }

  // Prevent unauthorized self-promotion to admin.
  if (data.role === 'admin') {
    if (!env.adminRegistrationCode || data.adminCode !== env.adminRegistrationCode) {
      throw new AppError(
        'A valid administrator invite code is required to register an Admin account.',
        403,
        'ADMIN_CODE_INVALID'
      );
    }
  }

  const existing = await User.findOne({ email: data.email });
  if (existing) {
    throw new AppError('An account with this email address already exists.', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await User.hashPassword(data.password);
  const user = await User.create({
    name: data.name,
    email: data.email,
    passwordHash,
    role: data.role,
    jobTitle: data.jobTitle,
    department: data.department,
    lastLoginAt: new Date(),
  });

  const token = signAuthToken(user);
  res.cookie(env.cookieName, token, getCookieOptions());

  await logActivity({
    actor: user._id,
    entityType: 'user',
    entityId: user._id,
    action: 'USER_REGISTERED',
    summary: `${user.name} registered as ${user.role.replace('_', ' ')}.`,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Account created successfully.',
    data: { user: user.toSafeJSON() },
  });
});

const login = asyncHandler(async (req, res) => {
  const { errors, data } = validateLoginInput(req.body);
  if (errors.length > 0) {
    throw new AppError('Please enter a valid email and password.', 400, 'VALIDATION_ERROR', errors);
  }

  const user = await User.findOne({ email: data.email }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new AppError('This account has been deactivated. Contact your administrator.', 403, 'ACCOUNT_INACTIVE');
  }

  const isMatch = await user.comparePassword(data.password);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signAuthToken(user);
  res.cookie(env.cookieName, token, getCookieOptions());

  await logActivity({
    actor: user._id,
    entityType: 'user',
    entityId: user._id,
    action: 'USER_LOGGED_IN',
    summary: `${user.name} signed in to PARAMPARA.`,
  });

  return sendSuccess(res, {
    message: 'Signed in successfully.',
    data: { user: user.toSafeJSON() },
  });
});

const logout = asyncHandler(async (req, res) => {
  res.clearCookie(env.cookieName, {
    httpOnly: true,
    sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
    secure: env.nodeEnv === 'production',
    path: '/',
  });

  return sendSuccess(res, {
    message: 'Signed out successfully.',
    data: null,
  });
});

const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    message: 'Active session loaded.',
    data: { user: req.user.toSafeJSON() },
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const { errors, data } = validateChangePasswordInput(req.body);
  if (errors.length > 0) {
    throw new AppError('Please fix the password fields.', 400, 'VALIDATION_ERROR', errors);
  }

  const user = await User.findById(req.user._id).select('+passwordHash');
  const isCurrentValid = await user.comparePassword(data.currentPassword);
  if (!isCurrentValid) {
    throw new AppError('Current password is incorrect.', 401, 'INVALID_CURRENT_PASSWORD');
  }

  user.passwordHash = await User.hashPassword(data.newPassword);
  await user.save();

  await logActivity({
    actor: user._id,
    entityType: 'user',
    entityId: user._id,
    action: 'PASSWORD_CHANGED',
    summary: `${user.name} updated their account password.`,
  });

  return sendSuccess(res, {
    message: 'Password updated successfully.',
    data: null,
  });
});

module.exports = { register, login, logout, getMe, changePassword };
