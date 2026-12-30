const mongoose = require('mongoose');
const { Handover, HANDOVER_STATUSES } = require('../models/Handover');
const { HandoverVersion } = require('../models/HandoverVersion');
const { Project } = require('../models/Project');
const { ProjectTask } = require('../models/ProjectTask');
const { ProjectIssue } = require('../models/ProjectIssue');
const { ProjectModule } = require('../models/ProjectModule');
const { Dependency } = require('../models/Dependency');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const {
  buildAccessibleProjectFilter,
  canUserAccessProject,
  isAssignedOutgoing,
  isAssignedIncoming,
  extractId,
} = require('../middleware/projectAccess');
const {
  canTransitionStatus,
  sanitizeHandoverSections,
} = require('../validators/handoverValidators');
const { createVersionSnapshot, SECTION_KEYS } = require('../services/handoverVersionService');
const { scanHandoverSections } = require('../services/secretScannerService');
const { evaluateCompleteness } = require('../services/completenessService');
const { calculateReadinessScore } = require('../services/readinessScoreService');
const { detectKnowledgeGaps } = require('../services/riskDetectionService');
const { logActivity } = require('../services/activityLogService');

async function recomputeHandoverIntelligence(handover) {
  const projId = handover.project._id || handover.project;
  const [tasks, issues, modules, dependencies] = await Promise.all([
    ProjectTask.find({ project: projId }).lean(),
    ProjectIssue.find({ project: projId }).lean(),
    ProjectModule.find({ project: projId }).lean(),
    Dependency.find({ project: projId }).lean(),
  ]);

  const sections = handover.sections?.toObject ? handover.sections.toObject() : handover.sections || {};
  const secretWarnings = scanHandoverSections(sections);
  const completeness = evaluateCompleteness({ sections, tasks, issues });
  const readinessScore = calculateReadinessScore({
    sections,
    project: handover.project || {},
    tasks,
    issues,
    modules,
    dependencies,
    secretWarnings,
  });
  const knowledgeGaps = detectKnowledgeGaps({
    sections,
    tasks,
    issues,
    modules,
    dependencies,
    secretWarnings,
    existingGaps: handover.knowledgeGaps?.toObject
      ? handover.knowledgeGaps.toObject()
      : handover.knowledgeGaps || [],
  });

  handover.secretWarnings = secretWarnings;
  handover.completenessReport = {
    percentage: completeness.percentage,
    completedSections: completeness.completedSections,
    missingSections: completeness.missingSections,
    incompleteSections: completeness.incompleteSections,
    suggestions: completeness.suggestions,
    checkedAt: completeness.checkedAt,
  };
  handover.readinessScore = readinessScore;
  handover.knowledgeGaps = knowledgeGaps;

  return { completeness, readinessScore, knowledgeGaps };
}

const HANDOVER_POPULATE = [
  { path: 'project', select: 'title code status outgoingDeveloper incomingDeveloper members createdBy technologies repositoryUrl' },
  { path: 'createdBy', select: 'name email role' },
  { path: 'assignedTo', select: 'name email role' },
  { path: 'reviewedBy', select: 'name email role' },
];

async function loadHandoverWithProjectAccess(handoverId, user) {
  const handover = await Handover.findById(handoverId).populate(HANDOVER_POPULATE);
  if (!handover) {
    throw new AppError('Handover not found.', 404, 'HANDOVER_NOT_FOUND');
  }
  if (!canUserAccessProject(handover.project, user)) {
    throw new AppError('You are not authorised to access this handover.', 403, 'FORBIDDEN');
  }
  return handover;
}

const listHandovers = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const projectId = typeof req.query.projectId === 'string' ? req.query.projectId.trim() : '';

  const accessibleProjects = await Project.find(buildAccessibleProjectFilter(req.user)).select('_id');
  const accessibleIds = accessibleProjects.map((p) => p._id);

  const filter = { project: { $in: accessibleIds } };

  if (projectId) {
    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      throw new AppError('Invalid projectId filter.', 400, 'INVALID_ID');
    }
    const allowed = accessibleIds.some((id) => id.toString() === projectId);
    if (!allowed) {
      throw new AppError('You are not authorised to view handovers for this project.', 403, 'FORBIDDEN');
    }
    filter.project = projectId;
  }

  if (status && HANDOVER_STATUSES.includes(status)) {
    filter.status = status;
  }

  const [handovers, total] = await Promise.all([
    Handover.find(filter)
      .populate(HANDOVER_POPULATE)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Handover.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Handovers loaded successfully.',
    data: { handovers },
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  });
});

const createHandover = asyncHandler(async (req, res) => {
  const { project: projectId, title, sections } = req.body;

  if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
    throw new AppError('A valid project identifier is required.', 400, 'INVALID_ID');
  }

  const project = await Project.findById(projectId);
  if (!project) {
    throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  }

  const canCreate = req.user.role === 'admin' || isAssignedOutgoing(project, req.user);
  if (!canCreate) {
    throw new AppError(
      'Only an Admin or the project’s assigned Outgoing Developer can create a handover.',
      403,
      'FORBIDDEN'
    );
  }

  const cleanTitle = typeof title === 'string' ? title.trim() : '';
  if (cleanTitle.length < 3) {
    throw new AppError('Handover title must be at least 3 characters.', 400, 'VALIDATION_ERROR');
  }

  const handover = await Handover.create({
    project: project._id,
    title: cleanTitle,
    status: 'draft',
    createdBy: req.user._id,
    assignedTo: project.incomingDeveloper || null,
    sections: sanitizeHandoverSections(sections || {}),
    isLocked: false,
  });

  if (project.status === 'planning' || project.status === 'active') {
    project.status = 'handover_in_progress';
    await project.save();
  }

  await handover.populate(HANDOVER_POPULATE);

  await logActivity({
    actor: req.user._id,
    project: project._id,
    entityType: 'handover',
    entityId: handover._id,
    action: 'HANDOVER_CREATED',
    summary: `${req.user.name} created draft handover "${handover.title}".`,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Handover draft created successfully.',
    data: { handover },
  });
});

const getHandoverById = asyncHandler(async (req, res) => {
  const handover = await loadHandoverWithProjectAccess(req.params.id, req.user);

  const [tasks, issues, versionCount] = await Promise.all([
    ProjectTask.find({ project: handover.project._id }).sort({ status: 1, priority: -1 }),
    ProjectIssue.find({ project: handover.project._id }).sort({ status: 1, severity: -1 }),
    HandoverVersion.countDocuments({ handover: handover._id }),
  ]);

  return sendSuccess(res, {
    message: 'Handover loaded successfully.',
    data: {
      handover,
      linkedTasks: tasks,
      linkedIssues: issues,
      versionCount,
    },
  });
});

const updateHandover = asyncHandler(async (req, res) => {
  const handover = await loadHandoverWithProjectAccess(req.params.id, req.user);
  const canEdit =
    req.user.role === 'admin' ||
    isAssignedOutgoing(handover.project, req.user) ||
    extractId(handover.createdBy) === extractId(req.user._id);

  if (!canEdit) {
    throw new AppError(
      'Only an Admin or the assigned Outgoing Developer can edit this handover.',
      403,
      'FORBIDDEN'
    );
  }

  if (!['draft', 'clarification_requested'].includes(handover.status)) {
    throw new AppError(
      `Handover cannot be edited while in "${handover.status}" status.`,
      409,
      'HANDOVER_LOCKED'
    );
  }

  if (req.body.title !== undefined) {
    const cleanTitle = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    if (cleanTitle.length < 3) {
      throw new AppError('Handover title must be at least 3 characters.', 400, 'VALIDATION_ERROR');
    }
    handover.title = cleanTitle;
  }

  if (req.body.sections && typeof req.body.sections === 'object') {
    const sanitized = sanitizeHandoverSections(req.body.sections);
    handover.sections = {
      ...(handover.sections?.toObject ? handover.sections.toObject() : {}),
      ...sanitized,
    };
  }

  if (req.body.clarificationResponse !== undefined) {
    handover.clarificationResponse = String(req.body.clarificationResponse).trim().slice(0, 2000);
  }

  await recomputeHandoverIntelligence(handover);

  await handover.save();
  await handover.populate(HANDOVER_POPULATE);

  await logActivity({
    actor: req.user._id,
    project: handover.project._id,
    entityType: 'handover',
    entityId: handover._id,
    action: 'HANDOVER_UPDATED',
    summary: `${req.user.name} saved changes to handover "${handover.title}".`,
  });

  return sendSuccess(res, {
    message: 'Handover draft updated.',
    data: { handover },
  });
});

const submitHandover = asyncHandler(async (req, res) => {
  const handover = await loadHandoverWithProjectAccess(req.params.id, req.user);
  const canSubmit = req.user.role === 'admin' || isAssignedOutgoing(handover.project, req.user);
  if (!canSubmit) {
    throw new AppError('Only the assigned Outgoing Developer or Admin can submit this handover.', 403, 'FORBIDDEN');
  }

  if (!canTransitionStatus(handover.status, 'submitted')) {
    throw new AppError(`Cannot submit handover from "${handover.status}" status.`, 409, 'INVALID_TRANSITION');
  }

  const prevStatus = handover.status;
  await recomputeHandoverIntelligence(handover);
  handover.status = 'submitted';
  handover.submittedAt = new Date();
  handover.isLocked = true;
  handover.assignedTo = handover.project.incomingDeveloper || handover.assignedTo;
  await handover.save();

  const version = await createVersionSnapshot({
    handover,
    updatedBy: req.user._id,
    previousStatus: prevStatus,
    newStatus: 'submitted',
    changeSummary: 'Initial handover submission for incoming developer review.',
  });

  await logActivity({
    actor: req.user._id,
    project: handover.project._id,
    entityType: 'handover',
    entityId: handover._id,
    action: 'HANDOVER_SUBMITTED',
    summary: `${req.user.name} submitted handover "${handover.title}" (v${version.versionNumber}).`,
    metadata: { fromStatus: prevStatus, toStatus: 'submitted', versionNumber: version.versionNumber },
  });

  await handover.populate(HANDOVER_POPULATE);
  return sendSuccess(res, {
    message: 'Handover submitted for review.',
    data: { handover, version },
  });
});

const startReview = asyncHandler(async (req, res) => {
  const handover = await loadHandoverWithProjectAccess(req.params.id, req.user);
  const canReview = req.user.role === 'admin' || isAssignedIncoming(handover.project, req.user);
  if (!canReview) {
    throw new AppError('Only the assigned Incoming Developer or Admin can start review.', 403, 'FORBIDDEN');
  }

  if (!canTransitionStatus(handover.status, 'under_review')) {
    throw new AppError(`Cannot start review from "${handover.status}" status.`, 409, 'INVALID_TRANSITION');
  }

  const prevStatus = handover.status;
  handover.status = 'under_review';
  handover.reviewedBy = req.user._id;
  await handover.save();

  await logActivity({
    actor: req.user._id,
    project: handover.project._id,
    entityType: 'handover',
    entityId: handover._id,
    action: 'HANDOVER_REVIEW_STARTED',
    summary: `${req.user.name} started reviewing handover "${handover.title}".`,
    metadata: { fromStatus: prevStatus, toStatus: 'under_review' },
  });

  await handover.populate(HANDOVER_POPULATE);
  return sendSuccess(res, {
    message: 'Handover is now under review.',
    data: { handover },
  });
});

const requestClarification = asyncHandler(async (req, res) => {
  const handover = await loadHandoverWithProjectAccess(req.params.id, req.user);
  const canRequest = req.user.role === 'admin' || isAssignedIncoming(handover.project, req.user);
  if (!canRequest) {
    throw new AppError('Only the assigned Incoming Developer or Admin can request clarification.', 403, 'FORBIDDEN');
  }

  if (!canTransitionStatus(handover.status, 'clarification_requested')) {
    throw new AppError(
      `Cannot request clarification from "${handover.status}" status.`,
      409,
      'INVALID_TRANSITION'
    );
  }

  const note = typeof req.body.note === 'string' ? req.body.note.trim() : '';
  if (note.length < 5) {
    throw new AppError('Please explain what needs clarification (at least 5 characters).', 400, 'VALIDATION_ERROR');
  }

  const prevStatus = handover.status;
  handover.status = 'clarification_requested';
  handover.clarificationNote = note;
  handover.reviewedBy = req.user._id;
  handover.isLocked = false;
  await handover.save();

  const version = await createVersionSnapshot({
    handover,
    updatedBy: req.user._id,
    previousStatus: prevStatus,
    newStatus: 'clarification_requested',
    changeSummary: `Clarification requested: ${note.slice(0, 180)}`,
  });

  await logActivity({
    actor: req.user._id,
    project: handover.project._id,
    entityType: 'handover',
    entityId: handover._id,
    action: 'CLARIFICATION_REQUESTED',
    summary: `${req.user.name} requested clarification on "${handover.title}".`,
    metadata: { fromStatus: prevStatus, toStatus: 'clarification_requested' },
  });

  await handover.populate(HANDOVER_POPULATE);
  return sendSuccess(res, {
    message: 'Clarification request sent to the outgoing developer.',
    data: { handover, version },
  });
});

const resubmitHandover = asyncHandler(async (req, res) => {
  const handover = await loadHandoverWithProjectAccess(req.params.id, req.user);
  const canResubmit = req.user.role === 'admin' || isAssignedOutgoing(handover.project, req.user);
  if (!canResubmit) {
    throw new AppError('Only the assigned Outgoing Developer or Admin can resubmit.', 403, 'FORBIDDEN');
  }

  if (!canTransitionStatus(handover.status, 'resubmitted')) {
    throw new AppError(`Cannot resubmit handover from "${handover.status}" status.`, 409, 'INVALID_TRANSITION');
  }

  const responseNote =
    typeof req.body.clarificationResponse === 'string'
      ? req.body.clarificationResponse.trim()
      : handover.clarificationResponse;

  const prevStatus = handover.status;
  handover.status = 'resubmitted';
  handover.clarificationResponse = responseNote;
  handover.versionNumber += 1;
  handover.submittedAt = new Date();
  handover.isLocked = true;
  await handover.save();

  const version = await createVersionSnapshot({
    handover,
    updatedBy: req.user._id,
    previousStatus: prevStatus,
    newStatus: 'resubmitted',
    changeSummary: responseNote
      ? `Resubmitted after clarification: ${responseNote.slice(0, 180)}`
      : 'Resubmitted updated handover documentation.',
  });

  await logActivity({
    actor: req.user._id,
    project: handover.project._id,
    entityType: 'handover',
    entityId: handover._id,
    action: 'HANDOVER_RESUBMITTED',
    summary: `${req.user.name} resubmitted "${handover.title}" (v${version.versionNumber}).`,
    metadata: { fromStatus: prevStatus, toStatus: 'resubmitted', versionNumber: version.versionNumber },
  });

  await handover.populate(HANDOVER_POPULATE);
  return sendSuccess(res, {
    message: 'Handover resubmitted successfully.',
    data: { handover, version },
  });
});

const acceptHandover = asyncHandler(async (req, res) => {
  const handover = await loadHandoverWithProjectAccess(req.params.id, req.user);
  const canAccept = req.user.role === 'admin' || isAssignedIncoming(handover.project, req.user);
  if (!canAccept) {
    throw new AppError('Only the assigned Incoming Developer or Admin can accept this handover.', 403, 'FORBIDDEN');
  }

  if (!canTransitionStatus(handover.status, 'accepted')) {
    throw new AppError(`Cannot accept handover from "${handover.status}" status.`, 409, 'INVALID_TRANSITION');
  }

  const prevStatus = handover.status;
  handover.status = 'accepted';
  handover.acceptedAt = new Date();
  handover.reviewedBy = req.user._id;
  handover.isLocked = true;
  await handover.save();

  await Project.findByIdAndUpdate(handover.project._id, {
    status: 'completed',
    progress: 100,
  });

  const version = await createVersionSnapshot({
    handover,
    updatedBy: req.user._id,
    previousStatus: prevStatus,
    newStatus: 'accepted',
    changeSummary: 'Handover formally accepted and locked.',
  });

  await logActivity({
    actor: req.user._id,
    project: handover.project._id,
    entityType: 'handover',
    entityId: handover._id,
    action: 'HANDOVER_ACCEPTED',
    summary: `${req.user.name} accepted handover "${handover.title}".`,
    metadata: { fromStatus: prevStatus, toStatus: 'accepted', versionNumber: version.versionNumber },
  });

  await handover.populate(HANDOVER_POPULATE);
  return sendSuccess(res, {
    message: 'Handover accepted and archived in version history.',
    data: { handover, version },
  });
});

const rejectHandover = asyncHandler(async (req, res) => {
  const handover = await loadHandoverWithProjectAccess(req.params.id, req.user);
  const canReject = req.user.role === 'admin' || isAssignedIncoming(handover.project, req.user);
  if (!canReject) {
    throw new AppError('Only the assigned Incoming Developer or Admin can reject this handover.', 403, 'FORBIDDEN');
  }

  if (!canTransitionStatus(handover.status, 'rejected')) {
    throw new AppError(`Cannot reject handover from "${handover.status}" status.`, 409, 'INVALID_TRANSITION');
  }

  const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
  if (reason.length < 5) {
    throw new AppError('A clear rejection reason is required (at least 5 characters).', 400, 'VALIDATION_ERROR');
  }

  const prevStatus = handover.status;
  handover.status = 'rejected';
  handover.rejectionReason = reason;
  handover.rejectedAt = new Date();
  handover.reviewedBy = req.user._id;
  handover.isLocked = true;
  await handover.save();

  const version = await createVersionSnapshot({
    handover,
    updatedBy: req.user._id,
    previousStatus: prevStatus,
    newStatus: 'rejected',
    changeSummary: `Handover rejected: ${reason.slice(0, 180)}`,
  });

  await logActivity({
    actor: req.user._id,
    project: handover.project._id,
    entityType: 'handover',
    entityId: handover._id,
    action: 'HANDOVER_REJECTED',
    summary: `${req.user.name} rejected handover "${handover.title}".`,
    metadata: { fromStatus: prevStatus, toStatus: 'rejected', reason },
  });

  await handover.populate(HANDOVER_POPULATE);
  return sendSuccess(res, {
    message: 'Handover rejected and recorded in version history.',
    data: { handover, version },
  });
});

const getHandoverVersions = asyncHandler(async (req, res) => {
  const handover = await loadHandoverWithProjectAccess(req.params.id, req.user);
  const versions = await HandoverVersion.find({ handover: handover._id })
    .populate('updatedBy', 'name email role')
    .sort({ versionNumber: -1 });

  return sendSuccess(res, {
    message: 'Handover versions loaded.',
    data: { versions },
  });
});

const compareHandoverVersions = asyncHandler(async (req, res) => {
  const handover = await loadHandoverWithProjectAccess(req.params.id, req.user);
  const fromNum = Number(req.query.from);
  const toNum = Number(req.query.to);

  if (!Number.isInteger(fromNum) || !Number.isInteger(toNum)) {
    throw new AppError('Provide integer "from" and "to" version numbers to compare.', 400, 'VALIDATION_ERROR');
  }

  const [vFrom, vTo] = await Promise.all([
    HandoverVersion.findOne({ handover: handover._id, versionNumber: fromNum }),
    HandoverVersion.findOne({ handover: handover._id, versionNumber: toNum }),
  ]);
  if (!vFrom || !vTo) {
    throw new AppError('One or both requested versions were not found.', 404, 'VERSION_NOT_FOUND');
  }

  const beforeSec = vFrom.snapshot?.sections || {};
  const afterSec = vTo.snapshot?.sections || {};

  const diffs = SECTION_KEYS.map((key) => {
    const before = Array.isArray(beforeSec[key])
      ? beforeSec[key].map((i) => (typeof i === 'string' ? i : JSON.stringify(i))).join(', ')
      : String(beforeSec[key] || '');
    const after = Array.isArray(afterSec[key])
      ? afterSec[key].map((i) => (typeof i === 'string' ? i : JSON.stringify(i))).join(', ')
      : String(afterSec[key] || '');
    return {
      key,
      label: key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()),
      before,
      after,
      changed: before !== after,
    };
  });

  return sendSuccess(res, {
    message: `Comparing version ${fromNum} and version ${toNum}.`,
    data: {
      fromVersion: { versionNumber: vFrom.versionNumber, newStatus: vFrom.newStatus, createdAt: vFrom.createdAt },
      toVersion: { versionNumber: vTo.versionNumber, newStatus: vTo.newStatus, createdAt: vTo.createdAt },
      diffs,
      changedCount: diffs.filter((d) => d.changed).length,
    },
  });
});

const checkCompleteness = asyncHandler(async (req, res) => {
  const handover = await loadHandoverWithProjectAccess(req.params.id, req.user);
  const { completeness, readinessScore } = await recomputeHandoverIntelligence(handover);
  await handover.save();

  return sendSuccess(res, {
    message: `Completeness check finished: ${completeness.percentage}% complete.`,
    data: {
      handoverId: handover._id,
      completeness,
      readinessScore,
      secretWarnings: handover.secretWarnings,
    },
  });
});

const calculateScore = asyncHandler(async (req, res) => {
  const handover = await loadHandoverWithProjectAccess(req.params.id, req.user);
  const { readinessScore, completeness } = await recomputeHandoverIntelligence(handover);
  await handover.save();

  return sendSuccess(res, {
    message: `Readiness score recalculated: ${readinessScore.overall}/100.`,
    data: {
      handoverId: handover._id,
      readinessScore,
      completeness,
    },
  });
});

const getHandoverRisks = asyncHandler(async (req, res) => {
  const handover = await loadHandoverWithProjectAccess(req.params.id, req.user);
  await recomputeHandoverIntelligence(handover);
  await handover.save();

  return sendSuccess(res, {
    message: 'Knowledge gaps and risks analyzed.',
    data: {
      handoverId: handover._id,
      risks: handover.knowledgeGaps,
      secretWarnings: handover.secretWarnings,
    },
  });
});

const updateRiskStatus = asyncHandler(async (req, res) => {
  const handover = await loadHandoverWithProjectAccess(req.params.id, req.user);
  const canUpdate = req.user.role === 'admin' || isAssignedOutgoing(handover.project, req.user);
  if (!canUpdate) {
    throw new AppError(
      'Only an Admin or the assigned Outgoing Developer can resolve or reopen knowledge gaps.',
      403,
      'FORBIDDEN'
    );
  }

  const risk = handover.knowledgeGaps.id(req.params.riskId);
  if (!risk) {
    throw new AppError('Knowledge gap record not found.', 404, 'RISK_NOT_FOUND');
  }

  const nextStatus = req.body.status === 'resolved' ? 'resolved' : 'open';
  const resolutionNote =
    typeof req.body.resolutionNote === 'string' ? req.body.resolutionNote.trim().slice(0, 500) : '';

  risk.status = nextStatus;
  if (nextStatus === 'resolved') {
    risk.resolvedBy = req.user._id;
    risk.resolvedAt = new Date();
    risk.resolutionNote = resolutionNote;
  } else {
    risk.resolvedBy = null;
    risk.resolvedAt = null;
    risk.resolutionNote = '';
  }

  await handover.save();

  await logActivity({
    actor: req.user._id,
    project: handover.project._id,
    entityType: 'risk',
    entityId: risk._id,
    action: nextStatus === 'resolved' ? 'RISK_RESOLVED' : 'RISK_REOPENED',
    summary: `${req.user.name} marked "${risk.title}" as ${nextStatus}.`,
    metadata: { ruleKey: risk.ruleKey },
  });

  return sendSuccess(res, {
    message: `Knowledge gap marked as ${nextStatus}.`,
    data: { risk, risks: handover.knowledgeGaps },
  });
});

module.exports = {
  listHandovers,
  createHandover,
  getHandoverById,
  updateHandover,
  submitHandover,
  startReview,
  requestClarification,
  resubmitHandover,
  acceptHandover,
  rejectHandover,
  getHandoverVersions,
  compareHandoverVersions,
  checkCompleteness,
  calculateScore,
  getHandoverRisks,
  updateRiskStatus,
};
