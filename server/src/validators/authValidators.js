const { USER_ROLES } = require('../models/User');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validatePasswordStrength(password) {
  const errors = [];
  if (typeof password !== 'string' || password.length < 8) {
    errors.push('Password must be at least 8 characters long.');
  }
  if (!/[A-Z]/.test(password || '')) {
    errors.push('Password must include at least one uppercase letter.');
  }
  if (!/[a-z]/.test(password || '')) {
    errors.push('Password must include at least one lowercase letter.');
  }
  if (!/[0-9]/.test(password || '')) {
    errors.push('Password must include at least one number.');
  }
  return errors;
}

function validateRegisterInput(body = {}) {
  const errors = [];
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const role = typeof body.role === 'string' ? body.role.trim() : 'incoming_dev';
  const adminCode = typeof body.adminCode === 'string' ? body.adminCode.trim() : '';
  const jobTitle = typeof body.jobTitle === 'string' ? body.jobTitle.trim() : '';
  const department = typeof body.department === 'string' ? body.department.trim() : '';

  if (name.length < 2 || name.length > 80) {
    errors.push({ field: 'name', message: 'Full name must be between 2 and 80 characters.' });
  }
  if (!EMAIL_REGEX.test(email)) {
    errors.push({ field: 'email', message: 'Please provide a valid email address.' });
  }
  const passwordErrors = validatePasswordStrength(password);
  for (const msg of passwordErrors) {
    errors.push({ field: 'password', message: msg });
  }
  if (!USER_ROLES.includes(role)) {
    errors.push({ field: 'role', message: 'Invalid role selected.' });
  }

  return {
    errors,
    data: { name, email, password, role, adminCode, jobTitle, department },
  };
}

function validateLoginInput(body = {}) {
  const errors = [];
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!EMAIL_REGEX.test(email)) {
    errors.push({ field: 'email', message: 'Please provide a valid email address.' });
  }
  if (!password) {
    errors.push({ field: 'password', message: 'Password is required.' });
  }

  return { errors, data: { email, password } };
}

function validateChangePasswordInput(body = {}) {
  const errors = [];
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

  if (!currentPassword) {
    errors.push({ field: 'currentPassword', message: 'Current password is required.' });
  }
  for (const msg of validatePasswordStrength(newPassword)) {
    errors.push({ field: 'newPassword', message: msg });
  }
  if (currentPassword && newPassword && currentPassword === newPassword) {
    errors.push({ field: 'newPassword', message: 'New password must differ from current password.' });
  }

  return { errors, data: { currentPassword, newPassword } };
}

function validateProfileUpdateInput(body = {}) {
  const errors = [];
  const update = {};

  if (body.name !== undefined) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (name.length < 2 || name.length > 80) {
      errors.push({ field: 'name', message: 'Full name must be between 2 and 80 characters.' });
    } else {
      update.name = name;
    }
  }
  if (body.jobTitle !== undefined) {
    const jobTitle = typeof body.jobTitle === 'string' ? body.jobTitle.trim() : '';
    if (jobTitle.length > 80) {
      errors.push({ field: 'jobTitle', message: 'Job title cannot exceed 80 characters.' });
    } else {
      update.jobTitle = jobTitle;
    }
  }
  if (body.department !== undefined) {
    const department = typeof body.department === 'string' ? body.department.trim() : '';
    if (department.length > 80) {
      errors.push({ field: 'department', message: 'Branch / department cannot exceed 80 characters.' });
    } else {
      update.department = department;
    }
  }
  if (body.organization !== undefined) {
    const organization = typeof body.organization === 'string' ? body.organization.trim() : '';
    if (organization.length > 120) {
      errors.push({ field: 'organization', message: 'College / institution cannot exceed 120 characters.' });
    } else {
      update.organization = organization;
    }
  }
  if (body.graduationYear !== undefined) {
    const graduationYear = String(body.graduationYear || '').trim();
    if (graduationYear && !/^\d{4}$/.test(graduationYear)) {
      errors.push({ field: 'graduationYear', message: 'Please enter a valid 4-digit graduation year.' });
    } else {
      update.graduationYear = graduationYear;
    }
  }
  if (body.fieldsOfInterest !== undefined) {
    if (!Array.isArray(body.fieldsOfInterest)) {
      errors.push({ field: 'fieldsOfInterest', message: 'Fields of interest must be a list of strings.' });
    } else {
      update.fieldsOfInterest = [...new Set(
        body.fieldsOfInterest
          .filter((s) => typeof s === 'string')
          .map((s) => s.trim())
          .filter(Boolean)
      )].slice(0, 12);
    }
  }
  if (typeof body.onboardingCompleted === 'boolean') {
    update.onboardingCompleted = body.onboardingCompleted;
  }
  if (body.bio !== undefined) {
    const bio = typeof body.bio === 'string' ? body.bio.trim() : '';
    if (bio.length > 500) {
      errors.push({ field: 'bio', message: 'Bio cannot exceed 500 characters.' });
    } else {
      update.bio = bio;
    }
  }
  if (body.skills !== undefined) {
    if (!Array.isArray(body.skills)) {
      errors.push({ field: 'skills', message: 'Skills must be a list of strings.' });
    } else {
      update.skills = body.skills
        .filter((s) => typeof s === 'string')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20);
    }
  }
  if (body.preferences !== undefined && typeof body.preferences === 'object' && body.preferences !== null) {
    const prefs = {};
    if (typeof body.preferences.emailNotifications === 'boolean') {
      prefs.emailNotifications = body.preferences.emailNotifications;
    }
    if (typeof body.preferences.compactTables === 'boolean') {
      prefs.compactTables = body.preferences.compactTables;
    }
    if (body.preferences.theme === 'light' || body.preferences.theme === 'dark') {
      prefs.theme = body.preferences.theme;
    }
    if (Object.keys(prefs).length > 0) {
      update.preferences = prefs;
    }
  }

  return { errors, data: update };
}

module.exports = {
  validateRegisterInput,
  validateLoginInput,
  validateChangePasswordInput,
  validateProfileUpdateInput,
  validatePasswordStrength,
};
