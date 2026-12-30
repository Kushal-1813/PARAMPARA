/**
 * Deterministic Knowledge Gap & Risk Detector.
 * Uses stable `ruleKey` values so re-running detection preserves resolved states.
 */
function detectKnowledgeGaps({
  sections = {},
  issues = [],
  tasks = [],
  modules = [],
  dependencies = [],
  secretWarnings = [],
  existingGaps = [],
}) {
  const existingByKey = new Map();
  for (const gap of existingGaps || []) {
    if (gap && gap.ruleKey) {
      existingByKey.set(gap.ruleKey, gap);
    }
  }

  const detected = [];

  const pushRule = ({ ruleKey, title, description, severity, suggestedAction, affectedModule = null }) => {
    const prev = existingByKey.get(ruleKey);
    detected.push({
      ruleKey,
      title,
      description,
      severity,
      source: 'deterministic',
      affectedModule,
      suggestedAction,
      status: prev?.status === 'resolved' ? 'resolved' : 'open',
      resolvedBy: prev?.resolvedBy || null,
      resolvedAt: prev?.resolvedAt || null,
      resolutionNote: prev?.resolutionNote || '',
    });
  };

  if (secretWarnings.length > 0) {
    pushRule({
      ruleKey: 'SECURITY_SECRETS_DETECTED',
      title: 'Potential Credentials Detected in Documentation',
      description: `${secretWarnings.length} secret-like pattern(s) were detected across handover text fields.`,
      severity: 'critical',
      suggestedAction:
        'Remove all real passwords, API keys, and tokens immediately and replace them with safe placeholders.',
    });
  }

  if (String(sections.localSetupInstructions || '').trim().length < 30) {
    pushRule({
      ruleKey: 'MISSING_LOCAL_SETUP',
      title: 'Local Setup Instructions Missing or Incomplete',
      description: 'An incoming developer may not be able to install dependencies or boot the app locally.',
      severity: 'critical',
      suggestedAction: 'Add step-by-step install, environment, seed, and startup commands.',
    });
  }

  if (String(sections.deploymentInstructions || '').trim().length < 30) {
    pushRule({
      ruleKey: 'MISSING_DEPLOYMENT_DOCS',
      title: 'Deployment Instructions Missing',
      description: 'No complete production build, deployment, or rollback procedure is documented.',
      severity: 'high',
      suggestedAction: 'Document hosting configuration, build commands, environment setup, and rollback steps.',
    });
  }

  if (String(sections.databaseInformation || '').trim().length < 30) {
    pushRule({
      ruleKey: 'MISSING_DB_CONFIG',
      title: 'Database Configuration Not Documented',
      description: 'Collections, relationships, indexes, or connection instructions are missing.',
      severity: 'high',
      suggestedAction: 'Summarise the MongoDB parampara collections, key relations, and safe connection setup.',
    });
  }

  if (String(sections.environmentConfiguration || '').trim().length < 25) {
    pushRule({
      ruleKey: 'MISSING_ENV_TEMPLATE',
      title: 'Environment Variable Template Missing',
      description: 'Required backend/frontend environment variable names are not documented.',
      severity: 'high',
      suggestedAction: 'List all variable names with safe placeholder values (never real secrets).',
    });
  }

  if (String(sections.testingInstructions || '').trim().length < 30) {
    pushRule({
      ruleKey: 'INCOMPLETE_TESTING_DOCS',
      title: 'Testing Instructions Incomplete',
      description: 'Automated test commands and manual QA verification steps are missing or too brief.',
      severity: 'medium',
      suggestedAction: 'Document how to run unit/integration tests and list key manual smoke-test checks.',
    });
  }

  const openBugsWithoutNotes = issues.filter(
    (i) => i.status !== 'resolved' && String(i.troubleshootingNotes || '').trim().length < 15
  );
  if (openBugsWithoutNotes.length > 0) {
    pushRule({
      ruleKey: 'UNEXPLAINED_OPEN_BUGS',
      title: `${openBugsWithoutNotes.length} Open Bug(s) Lack Troubleshooting Notes`,
      description: `Open issue(s) such as "${openBugsWithoutNotes[0].title}" have no documented workaround or debugging hints.`,
      severity: openBugsWithoutNotes.some((b) => b.severity === 'critical' || b.severity === 'high')
        ? 'high'
        : 'medium',
      suggestedAction: 'Add reproduction steps, root-cause clues, or temporary workarounds for every open bug.',
    });
  }

  const pendingTasks = tasks.filter((t) => t.status !== 'completed');
  if (pendingTasks.length === 0 && String(sections.pendingTasksSummary || '').trim().length < 25) {
    pushRule({
      ruleKey: 'MISSING_PENDING_TASKS',
      title: 'Pending Tasks Not Documented',
      description: 'No upcoming tasks or explicit completion statement are documented for the incoming developer.',
      severity: 'medium',
      suggestedAction: 'Add remaining tasks with priorities or clearly document what requires first-week attention.',
    });
  }

  if (!Array.isArray(sections.technicalDecisions) || sections.technicalDecisions.length === 0) {
    pushRule({
      ruleKey: 'MISSING_TECH_DECISIONS',
      title: 'Technical Decisions & Rationale Not Recorded',
      description: 'Key architectural trade-offs and design choices are missing.',
      severity: 'low',
      suggestedAction: 'Record major design choices along with rationale so incoming devs avoid regressions.',
    });
  }

  // Forward-compatible checks for Phase 6 dependency map modules & connections
  for (const mod of modules || []) {
    if (mod.isCritical && !mod.owner) {
      pushRule({
        ruleKey: `OWNERLESS_MODULE_${mod._id}`,
        title: `Critical Module "${mod.name}" Has No Assigned Owner`,
        description: 'This critical architecture module lacks an accountable developer owner.',
        severity: 'high',
        affectedModule: mod._id,
        suggestedAction: 'Assign an owner in the Dependency Mapping workspace.',
      });
    }
  }

  for (const dep of dependencies || []) {
    if (dep.isCritical && String(dep.description || '').trim().length < 15) {
      pushRule({
        ruleKey: `UNEXPLAINED_DEP_${dep._id}`,
        title: 'Critical Dependency Lacks Explanation',
        description: 'A critical connection between project modules has no explanatory note.',
        severity: 'medium',
        affectedModule: dep.sourceModule?._id || dep.sourceModule || null,
        suggestedAction: 'Describe why this dependency is critical and how failures behave.',
      });
    }
  }

  // Keep any previously stored AI-suggested risks untouched
  for (const gap of existingGaps || []) {
    if (gap.source === 'ai_suggested') {
      detected.push(gap);
    }
  }

  return detected;
}

module.exports = { detectKnowledgeGaps };
