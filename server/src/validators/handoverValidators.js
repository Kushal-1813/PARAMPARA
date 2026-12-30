const { TASK_STATUSES, TASK_PRIORITIES } = require('../models/ProjectTask');
const { ISSUE_SEVERITIES, ISSUE_STATUSES } = require('../models/ProjectIssue');
const { normalizeStringArray, isValidUrl } = require('./projectValidators');

const ALLOWED_TEXT_SECTIONS = [
  'projectOverview',
  'projectObjectives',
  'currentDevelopmentStatus',
  'completedTasksSummary',
  'pendingTasksSummary',
  'unresolvedBugsSummary',
  'technicalArchitecture',
  'databaseInformation',
  'apiDocumentation',
  'localSetupInstructions',
  'environmentConfiguration',
  'deploymentInstructions',
  'knownLimitations',
  'recommendations',
  'testingInstructions',
];

const ALLOWED_TRANSITIONS = {
  draft: ['submitted'],
  submitted: ['under_review', 'clarification_requested', 'accepted', 'rejected'],
  under_review: ['clarification_requested', 'accepted', 'rejected'],
  clarification_requested: ['resubmitted'],
  resubmitted: ['under_review', 'clarification_requested', 'accepted', 'rejected'],
  accepted: [],
  rejected: [],
};

function canTransitionStatus(fromStatus, toStatus) {
  const allowed = ALLOWED_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

function sanitizeHandoverSections(input = {}) {
  const sanitized = {};

  for (const key of ALLOWED_TEXT_SECTIONS) {
    if (input[key] !== undefined) {
      sanitized[key] = typeof input[key] === 'string' ? input[key].trim() : '';
    }
  }

  if (input.technologiesAndFrameworks !== undefined) {
    sanitized.technologiesAndFrameworks = normalizeStringArray(input.technologiesAndFrameworks, 40);
  }

  if (input.importantResources !== undefined) {
    const items = Array.isArray(input.importantResources) ? input.importantResources : [];
    sanitized.importantResources = items
      .filter((r) => r && typeof r.label === 'string' && typeof r.url === 'string')
      .map((r) => ({
        label: r.label.trim().slice(0, 120),
        url: r.url.trim().slice(0, 500),
        type: typeof r.type === 'string' ? r.type.trim().slice(0, 40) : 'documentation',
      }))
      .filter((r) => r.label && isValidUrl(r.url));
  }

  if (input.technicalDecisions !== undefined) {
    const items = Array.isArray(input.technicalDecisions) ? input.technicalDecisions : [];
    sanitized.technicalDecisions = items
      .filter((d) => d && typeof d.decision === 'string' && d.decision.trim())
      .map((d) => ({
        decision: d.decision.trim().slice(0, 240),
        rationale: typeof d.rationale === 'string' ? d.rationale.trim().slice(0, 1000) : '',
        impact: typeof d.impact === 'string' ? d.impact.trim().slice(0, 500) : '',
      }));
  }

  return sanitized;
}

function validateTaskInput(body = {}, { isUpdate = false } = {}) {
  const errors = [];
  const data = {};

  if (!isUpdate || body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (title.length < 3 || title.length > 160) {
      errors.push({ field: 'title', message: 'Task title must be between 3 and 160 characters.' });
    } else {
      data.title = title;
    }
  }
  if (body.description !== undefined) {
    data.description = typeof body.description === 'string' ? body.description.trim() : '';
  }
  if (body.status !== undefined) {
    if (!TASK_STATUSES.includes(body.status)) {
      errors.push({ field: 'status', message: 'Invalid task status.' });
    } else {
      data.status = body.status;
    }
  }
  if (body.priority !== undefined) {
    if (!TASK_PRIORITIES.includes(body.priority)) {
      errors.push({ field: 'priority', message: 'Invalid task priority.' });
    } else {
      data.priority = body.priority;
    }
  }
  if (body.weekNumber !== undefined) {
    if (body.weekNumber === null || body.weekNumber === '') {
      data.weekNumber = null;
    } else {
      const wk = Number(body.weekNumber);
      if (!Number.isInteger(wk) || wk < 1 || wk > 52) {
        errors.push({ field: 'weekNumber', message: 'Week number must be an integer between 1 and 52.' });
      } else {
        data.weekNumber = wk;
      }
    }
  }
  if (body.source === 'manual' || body.source === 'ai') {
    data.source = body.source;
  }
  if (body.dueDate !== undefined) {
    if (!body.dueDate) {
      data.dueDate = null;
    } else {
      const due = new Date(body.dueDate);
      if (Number.isNaN(due.getTime())) {
        errors.push({ field: 'dueDate', message: 'Please provide a valid due date.' });
      } else {
        data.dueDate = due;
      }
    }
  }

  return { errors, data };
}

function validateIssueInput(body = {}, { isUpdate = false } = {}) {
  const errors = [];
  const data = {};

  if (!isUpdate || body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (title.length < 3 || title.length > 160) {
      errors.push({ field: 'title', message: 'Issue title must be between 3 and 160 characters.' });
    } else {
      data.title = title;
    }
  }
  if (!isUpdate || body.description !== undefined) {
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (description.length < 5) {
      errors.push({ field: 'description', message: 'Issue description must be at least 5 characters.' });
    } else {
      data.description = description;
    }
  }
  if (body.severity !== undefined) {
    if (!ISSUE_SEVERITIES.includes(body.severity)) {
      errors.push({ field: 'severity', message: 'Invalid issue severity.' });
    } else {
      data.severity = body.severity;
    }
  }
  if (body.status !== undefined) {
    if (!ISSUE_STATUSES.includes(body.status)) {
      errors.push({ field: 'status', message: 'Invalid issue status.' });
    } else {
      data.status = body.status;
    }
  }
  if (body.stepsToReproduce !== undefined) {
    data.stepsToReproduce = typeof body.stepsToReproduce === 'string' ? body.stepsToReproduce.trim() : '';
  }
  if (body.troubleshootingNotes !== undefined) {
    data.troubleshootingNotes =
      typeof body.troubleshootingNotes === 'string' ? body.troubleshootingNotes.trim() : '';
  }

  return { errors, data };
}

module.exports = {
  ALLOWED_TEXT_SECTIONS,
  ALLOWED_TRANSITIONS,
  canTransitionStatus,
  sanitizeHandoverSections,
  validateTaskInput,
  validateIssueInput,
};
