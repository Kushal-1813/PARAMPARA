/**
 * Deterministic Handover Completeness Checker.
 * Uses transparent text/length and linked-record rules rather than AI guesses.
 */
const CHECK_ITEMS = [
  {
    key: 'projectOverview',
    label: 'Project Overview',
    minLength: 40,
    suggestion: 'Write a clear 2–3 sentence overview describing what the system does and who uses it.',
    sourceField: 'projectOverview',
  },
  {
    key: 'technicalArchitecture',
    label: 'Architecture Documentation',
    minLength: 60,
    suggestion: 'Describe frontend/backend layers, key services, middleware, and how data flows.',
    sourceField: 'technicalArchitecture',
  },
  {
    key: 'technologiesAndFrameworks',
    label: 'Technology Information',
    isArray: true,
    minItems: 2,
    suggestion: 'List the core frameworks, runtime, database, and tooling (e.g., MongoDB, Express, React, Node).',
    sourceField: 'technologiesAndFrameworks',
  },
  {
    key: 'databaseInformation',
    label: 'Database Setup',
    minLength: 40,
    suggestion: 'Document MongoDB collections, relationships, key indexes, and connection setup (no passwords).',
    sourceField: 'databaseInformation',
  },
  {
    key: 'apiDocumentation',
    label: 'API Documentation',
    minLength: 50,
    suggestion: 'List key REST endpoints, authentication requirements, and representative request/response formats.',
    sourceField: 'apiDocumentation',
  },
  {
    key: 'environmentConfiguration',
    label: 'Environment Setup',
    minLength: 30,
    suggestion: 'List required .env variable names with safe placeholder values (never real secrets).',
    sourceField: 'environmentConfiguration',
  },
  {
    key: 'deploymentInstructions',
    label: 'Deployment Instructions',
    minLength: 40,
    suggestion: 'Document build commands, hosting steps, environment configs, and rollback notes.',
    sourceField: 'deploymentInstructions',
  },
  {
    key: 'localSetupInstructions',
    label: 'Local Setup Instructions',
    minLength: 40,
    suggestion: 'Include exact commands to install dependencies, configure .env, seed data, and start servers.',
    sourceField: 'localSetupInstructions',
  },
  {
    key: 'pendingTasks',
    label: 'Pending Tasks',
    customCheck: ({ sections, tasks }) => {
      const textLen = String(sections.pendingTasksSummary || '').trim().length;
      const pendingCount = (tasks || []).filter((t) => t.status !== 'completed').length;
      if (textLen >= 30 || pendingCount >= 1) return 'complete';
      if (textLen > 0) return 'incomplete';
      return 'missing';
    },
    suggestion: 'Add pending tasks in the project Tasks tab or summarise immediate follow-up work.',
  },
  {
    key: 'unresolvedBugs',
    label: 'Unresolved Bugs',
    customCheck: ({ sections, issues }) => {
      const textLen = String(sections.unresolvedBugsSummary || '').trim().length;
      const issueCount = (issues || []).length;
      if (textLen >= 25 || issueCount >= 1) return 'complete';
      if (textLen > 0) return 'incomplete';
      return 'missing';
    },
    suggestion: 'Document known unresolved bugs with troubleshooting steps (or explicitly note if none exist).',
  },
  {
    key: 'testingInstructions',
    label: 'Testing Instructions',
    minLength: 35,
    suggestion: 'Provide test commands, smoke-test checklist, and any known test coverage gaps.',
    sourceField: 'testingInstructions',
  },
];

function evaluateCompleteness({ sections = {}, tasks = [], issues = [] }) {
  const completedSections = [];
  const incompleteSections = [];
  const missingSections = [];
  const suggestions = [];
  const checklist = [];

  for (const item of CHECK_ITEMS) {
    let status = 'missing';

    if (item.customCheck) {
      status = item.customCheck({ sections, tasks, issues });
    } else if (item.isArray) {
      const count = Array.isArray(sections[item.sourceField])
        ? sections[item.sourceField].filter(Boolean).length
        : 0;
      if (count >= item.minItems) status = 'complete';
      else if (count > 0) status = 'incomplete';
    } else {
      const len = String(sections[item.sourceField] || '').trim().length;
      if (len >= item.minLength) status = 'complete';
      else if (len > 0) status = 'incomplete';
    }

    if (status === 'complete') {
      completedSections.push(item.label);
    } else if (status === 'incomplete') {
      incompleteSections.push(item.label);
      suggestions.push(`${item.label}: ${item.suggestion}`);
    } else {
      missingSections.push(item.label);
      suggestions.push(`${item.label}: ${item.suggestion}`);
    }

    checklist.push({
      key: item.key,
      label: item.label,
      status,
      suggestion: status === 'complete' ? '' : item.suggestion,
    });
  }

  // Partial credit (50%) for incomplete sections keeps progress responsive
  const earnedUnits = completedSections.length + incompleteSections.length * 0.5;
  const percentage = Math.round((earnedUnits / CHECK_ITEMS.length) * 100);

  return {
    percentage,
    totalChecks: CHECK_ITEMS.length,
    completedSections,
    incompleteSections,
    missingSections,
    suggestions,
    checklist,
    checkedAt: new Date(),
  };
}

module.exports = { evaluateCompleteness, CHECK_ITEMS };
