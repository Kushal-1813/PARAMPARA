const mongoose = require('mongoose');
const { Project, PROJECT_DOMAINS, PROJECT_STATUSES, PROJECT_PRIORITIES } = require('../models/Project');
const { Handover } = require('../models/Handover');
const { HandoverVersion } = require('../models/HandoverVersion');
const { ProjectTask } = require('../models/ProjectTask');
const { ProjectIssue } = require('../models/ProjectIssue');
const { User } = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { validateProjectInput, normalizeTeamMembers } = require('../validators/projectValidators');
const {
  buildAccessibleProjectFilter,
  canUserAccessProject,
  extractId,
} = require('../middleware/projectAccess');
const { logActivity } = require('../services/activityLogService');

const POPULATE_FIELDS = [
  { path: 'createdBy', select: 'name email role' },
  { path: 'outgoingDeveloper', select: 'name email role jobTitle phone department organization' },
  { path: 'incomingDeveloper', select: 'name email role jobTitle phone department organization' },
  { path: 'members.user', select: 'name email role jobTitle' },
];

const listProjects = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const domain = typeof req.query.domain === 'string' ? req.query.domain.trim() : '';
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const priority = typeof req.query.priority === 'string' ? req.query.priority.trim() : '';
  const sortParam = typeof req.query.sort === 'string' ? req.query.sort : '-createdAt';

  const allowedSorts = new Set([
    'createdAt',
    '-createdAt',
    'title',
    '-title',
    'progress',
    '-progress',
    'endDate',
    '-endDate',
    'priority',
  ]);
  const sort = allowedSorts.has(sortParam) ? sortParam : '-createdAt';

  const accessFilter = buildAccessibleProjectFilter(req.user);
  const filters = [accessFilter];

  if (domain && PROJECT_DOMAINS.includes(domain)) {
    if (domain === 'electronics') {
      filters.push({ domain: { $in: ['electronics', 'iot_robotics'] } });
    } else if (domain === 'software') {
      filters.push({ domain: { $in: ['software', 'research'] } });
    } else {
      filters.push({ domain });
    }
  }
  if (status && PROJECT_STATUSES.includes(status)) {
    filters.push({ status });
  }
  if (priority && PROJECT_PRIORITIES.includes(priority)) {
    filters.push({ priority });
  }
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filters.push({
      $or: [
        { title: regex },
        { code: regex },
        { description: regex },
        { technologies: regex },
        { codeDescription: regex },
        { 'components.name': regex },
      ],
    });
  }

  const queryFilter = filters.length === 1 ? filters[0] : { $and: filters };

  const [projects, total] = await Promise.all([
    Project.find(queryFilter)
      .populate(POPULATE_FIELDS)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
    Project.countDocuments(queryFilter),
  ]);

  return sendSuccess(res, {
    message: 'Projects loaded successfully.',
    data: { projects },
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  });
});

const createProject = asyncHandler(async (req, res) => {
  const { errors, data } = validateProjectInput(req.body);
  if (errors.length > 0) {
    throw new AppError('Please fix the highlighted project fields.', 400, 'VALIDATION_ERROR', errors);
  }

  const existingCode = await Project.findOne({ code: data.code });
  if (existingCode) {
    throw new AppError(`Project code "${data.code}" is already in use.`, 409, 'DUPLICATE_CODE');
  }

  // Ensure assigned users exist if provided
  for (const field of ['outgoingDeveloper', 'incomingDeveloper']) {
    if (data[field]) {
      const dev = await User.findById(data[field]);
      if (!dev) {
        throw new AppError(`Assigned user for ${field} was not found.`, 404, 'USER_NOT_FOUND');
      }
    }
  }

  const project = await Project.create({
    ...data,
    createdBy: req.user._id,
  });

  await project.populate(POPULATE_FIELDS);

  await logActivity({
    actor: req.user._id,
    project: project._id,
    entityType: 'project',
    entityId: project._id,
    action: 'PROJECT_CREATED',
    summary: `${req.user.name} created project "${project.title}" (${project.code}).`,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Project created successfully.',
    data: { project },
  });
});

const getProjectById = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id).populate(POPULATE_FIELDS);
  if (!project) {
    throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  }

  const [taskCounts, issueCounts, handoverCount] = await Promise.all([
    ProjectTask.aggregate([
      { $match: { project: project._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    ProjectIssue.aggregate([
      { $match: { project: project._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Handover.countDocuments({ project: project._id }),
  ]);

  const toMap = (rows) => rows.reduce((acc, row) => ({ ...acc, [row._id]: row.count }), {});

  return sendSuccess(res, {
    message: 'Project details loaded.',
    data: {
      project,
      summary: {
        tasks: toMap(taskCounts),
        issues: toMap(issueCounts),
        handovers: handoverCount,
      },
    },
  });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) {
    throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  }

  const isHolder = extractId(project.incomingDeveloper) === extractId(req.user._id);
  const canEditProject =
    req.user.role === 'admin' ||
    extractId(project.outgoingDeveloper) === extractId(req.user._id);

  const requestedKeys = Object.keys(req.body || {});
  const isProgressOnlyUpdate =
    requestedKeys.length > 0 && requestedKeys.every((k) => k === 'progress' || k === 'status');

  if (!canEditProject && !(isHolder && isProgressOnlyUpdate)) {
    throw new AppError(
      'Only an Administrator or assigned Previous Lead can modify full project details.',
      403,
      'FORBIDDEN'
    );
  }

  const { errors, data } = validateProjectInput(req.body, { isUpdate: true });
  if (errors.length > 0) {
    throw new AppError('Please fix the highlighted project fields.', 400, 'VALIDATION_ERROR', errors);
  }

  if (data.code && data.code !== project.code) {
    const duplicate = await Project.findOne({ code: data.code, _id: { $ne: project._id } });
    if (duplicate) {
      throw new AppError(`Project code "${data.code}" is already in use.`, 409, 'DUPLICATE_CODE');
    }
  }

  Object.assign(project, data);
  await project.save();
  await project.populate(POPULATE_FIELDS);

  await logActivity({
    actor: req.user._id,
    project: project._id,
    entityType: 'project',
    entityId: project._id,
    action: 'PROJECT_UPDATED',
    summary: `${req.user.name} updated project "${project.title}".`,
  });

  return sendSuccess(res, {
    message: 'Project updated successfully.',
    data: { project },
  });
});

const assignDevelopers = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) {
    throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  }

  const { outgoingDeveloper, incomingDeveloper } = req.body;

  if (outgoingDeveloper !== undefined) {
    if (!outgoingDeveloper) {
      project.outgoingDeveloper = null;
    } else {
      if (!mongoose.Types.ObjectId.isValid(outgoingDeveloper)) {
        throw new AppError('Invalid outgoing developer ID.', 400, 'INVALID_ID');
      }
      const user = await User.findById(outgoingDeveloper);
      if (!user) throw new AppError('Outgoing developer not found.', 404, 'USER_NOT_FOUND');
      project.outgoingDeveloper = user._id;
    }
  }

  if (incomingDeveloper !== undefined) {
    if (!incomingDeveloper) {
      project.incomingDeveloper = null;
    } else {
      if (!mongoose.Types.ObjectId.isValid(incomingDeveloper)) {
        throw new AppError('Invalid incoming developer ID.', 400, 'INVALID_ID');
      }
      const user = await User.findById(incomingDeveloper);
      if (!user) throw new AppError('Incoming developer not found.', 404, 'USER_NOT_FOUND');
      project.incomingDeveloper = user._id;
    }
  }

  if (project.outgoingDeveloper && project.incomingDeveloper) {
    if (extractId(project.outgoingDeveloper) === extractId(project.incomingDeveloper)) {
      throw new AppError(
        'Outgoing and incoming developer should be different users.',
        400,
        'SAME_DEVELOPER'
      );
    }
    if (project.status === 'planning') {
      project.status = 'handover_in_progress';
    }
  }

  await project.save();
  await project.populate(POPULATE_FIELDS);

  await logActivity({
    actor: req.user._id,
    project: project._id,
    entityType: 'project',
    entityId: project._id,
    action: 'DEVELOPERS_ASSIGNED',
    summary: `${req.user.name} updated developer assignments for "${project.title}".`,
  });

  return sendSuccess(res, {
    message: 'Developer assignments updated.',
    data: { project },
  });
});

const addProjectMember = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) {
    throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  }

  const { userId, roleInProject = 'Contributor' } = req.body;
  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError('Valid userId is required.', 400, 'INVALID_ID');
  }

  const targetUser = await User.findById(userId);
  if (!targetUser) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }

  const alreadyMember = project.members.some((m) => extractId(m.user) === userId);
  if (alreadyMember) {
    throw new AppError('User is already a member of this project.', 409, 'ALREADY_MEMBER');
  }

  project.members.push({
    user: targetUser._id,
    roleInProject: String(roleInProject).trim().slice(0, 60) || 'Contributor',
  });
  await project.save();
  await project.populate(POPULATE_FIELDS);

  await logActivity({
    actor: req.user._id,
    project: project._id,
    entityType: 'project',
    entityId: project._id,
    action: 'MEMBER_ADDED',
    summary: `${req.user.name} added ${targetUser.name} to "${project.title}".`,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Team member added to project.',
    data: { project },
  });
});

const removeProjectMember = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) {
    throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  }

  const targetUserId = req.params.userId;
  const before = project.members.length;
  project.members = project.members.filter((m) => extractId(m.user) !== targetUserId);
  if (project.members.length === before) {
    throw new AppError('Member not found on this project.', 404, 'MEMBER_NOT_FOUND');
  }

  await project.save();
  await project.populate(POPULATE_FIELDS);

  return sendSuccess(res, {
    message: 'Team member removed from project.',
    data: { project },
  });
});

const optIntoProject = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) {
    throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  }

  const fullName = String(req.body.fullName || req.user.name || '').trim();
  const email = String(req.body.email || req.user.email || '').trim().toLowerCase();
  const phone = String(req.body.phone || '').trim();
  const institution = String(req.body.institution || '').trim();
  const department = String(req.body.department || '').trim();
  const yearOrBatch = String(req.body.yearOrBatch || '').trim();
  const teamMembersList = normalizeTeamMembers(req.body.teamMembers);
  const teamMembers = teamMembersList.join(', ');
  const notes = String(req.body.notes || '').trim();

  const errors = [];
  if (fullName.length < 2) {
    errors.push({ field: 'fullName', message: 'Full name is required.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.push({ field: 'email', message: 'Please provide a valid email address.' });
  }
  if (phone.replace(/\D/g, '').length < 7) {
    errors.push({ field: 'phone', message: 'Please provide a valid phone number.' });
  }
  if (institution.length < 2) {
    errors.push({ field: 'institution', message: 'Institution / organization / college name is required.' });
  }
  if (teamMembersList.length < 2) {
    errors.push({ field: 'teamMembers', message: 'Please enter at least 2 unique team member names.' });
  } else if (teamMembersList.length > 4) {
    errors.push({ field: 'teamMembers', message: 'A project can have at most 4 team members.' });
  }
  if (errors.length > 0) {
    throw new AppError('Please complete all required registration fields.', 400, 'VALIDATION_ERROR', errors);
  }

  const uid = extractId(req.user._id);
  const alreadyMember = project.members.some((m) => extractId(m.user) === uid);

  if (!project.incomingDeveloper || extractId(project.incomingDeveloper) === uid) {
    project.incomingDeveloper = req.user._id;
    project.teamMembers = teamMembersList;
    project.adoptionDetails = {
      fullName,
      email,
      phone,
      institution,
      department,
      yearOrBatch,
      teamMembers,
      notes,
      registeredAt: new Date(),
    };
    if (project.status === 'planning' || project.status === 'active') {
      project.status = 'handover_in_progress';
    }
  } else if (!alreadyMember) {
    project.members.push({ user: req.user._id, roleInProject: 'Builder' });
  }

  await project.save();
  await project.populate(POPULATE_FIELDS);

  await logActivity({
    actor: req.user._id,
    project: project._id,
    entityType: 'project',
    entityId: project._id,
    action: 'PROJECT_ADOPTED',
    summary: `${fullName} registered to adopt "${project.title}" (${project.code}).`,
  });

  return sendSuccess(res, {
    message: `Successfully registered for "${project.title}"!`,
    data: { project },
  });
});

const deleteProject = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) {
    throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  }

  await Promise.all([
    HandoverVersion.deleteMany({ project: project._id }),
    Handover.deleteMany({ project: project._id }),
    ProjectTask.deleteMany({ project: project._id }),
    ProjectIssue.deleteMany({ project: project._id }),
    Project.deleteOne({ _id: project._id }),
  ]);

  await logActivity({
    actor: req.user._id,
    entityType: 'project',
    entityId: project._id,
    action: 'PROJECT_DELETED',
    summary: `${req.user.name} deleted project "${project.title}" (${project.code}).`,
  });

  return sendSuccess(res, {
    message: 'Project and linked records deleted successfully.',
    data: null,
  });
});

module.exports = {
  listProjects,
  createProject,
  getProjectById,
  updateProject,
  assignDevelopers,
  optIntoProject,
  addProjectMember,
  removeProjectMember,
  deleteProject,
};
