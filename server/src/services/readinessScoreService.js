/**
 * Transparent, deterministic Handover Readiness Score engine (0–100).
 * Kept strictly separate from Incoming Developer Assessment Score (quiz %).
 *
 * Weights (total = 100):
 *  - Documentation Completeness:       25
 *  - Technical Setup & Environment:    25
 *  - Architecture & Dependencies:      15
 *  - Pending Tasks Documentation:      10
 *  - Unresolved Issues Documentation:  10
 *  - Testing Instructions:             10
 *  - Resources & Security Hygiene:      5
 */
function textScore(value, goodLength, maxPoints) {
  const len = String(value || '').trim().length;
  if (len === 0) return 0;
  if (len >= goodLength) return maxPoints;
  return Math.round((len / goodLength) * maxPoints * 10) / 10;
}

function calculateReadinessScore({
  sections = {},
  project = {},
  tasks = [],
  issues = [],
  modules = [],
  dependencies = [],
  secretWarnings = [],
}) {
  const categories = [];

  // 1. Documentation Completeness (25)
  const docPts =
    textScore(sections.projectOverview, 60, 6) +
    textScore(sections.projectObjectives, 40, 4) +
    textScore(sections.currentDevelopmentStatus, 40, 4) +
    textScore(sections.knownLimitations, 30, 3) +
    textScore(sections.recommendations, 40, 4) +
    (Array.isArray(sections.technologiesAndFrameworks) && sections.technologiesAndFrameworks.length >= 2
      ? 4
      : Array.isArray(sections.technologiesAndFrameworks) && sections.technologiesAndFrameworks.length === 1
        ? 2
        : 0);
  categories.push({
    key: 'documentation',
    label: 'Documentation Completeness',
    score: Math.min(25, Math.round(docPts)),
    maxScore: 25,
    notes: 'Covers overview, objectives, status, tech stack, limitations, and recommendations.',
  });

  // 2. Technical Setup & Environment (25)
  const setupPts =
    textScore(sections.localSetupInstructions, 60, 7) +
    textScore(sections.environmentConfiguration, 40, 5) +
    textScore(sections.databaseInformation, 50, 5) +
    textScore(sections.apiDocumentation, 60, 4) +
    textScore(sections.deploymentInstructions, 50, 4);
  categories.push({
    key: 'setup',
    label: 'Technical Setup & Environment',
    score: Math.min(25, Math.round(setupPts)),
    maxScore: 25,
    notes: 'Covers local setup, env template, database details, API docs, and deployment.',
  });

  // 3. Architecture & Dependency Mapping (15)
  let archPts = textScore(sections.technicalArchitecture, 70, 7);
  if (Array.isArray(sections.technicalDecisions) && sections.technicalDecisions.length > 0) {
    archPts += Math.min(3, sections.technicalDecisions.length * 1.5);
  }
  if (modules.length > 0) {
    const ownedRatio = modules.filter((m) => Boolean(m.owner)).length / modules.length;
    archPts += 2 + ownedRatio * 1;
  }
  if (dependencies.length > 0) {
    archPts += 2;
  }
  categories.push({
    key: 'architecture',
    label: 'Architecture & Dependency Mapping',
    score: Math.min(15, Math.round(archPts)),
    maxScore: 15,
    notes:
      modules.length > 0
        ? `Includes architecture notes, decisions, ${modules.length} module(s), and ${dependencies.length} dependency link(s).`
        : 'Architecture prose and technical decisions scored; add dependency map modules in Phase 6 to unlock full points.',
  });

  // 4. Pending Tasks Documentation (10)
  const summaryTaskPts = textScore(sections.pendingTasksSummary, 40, 5);
  const linkedTaskPts = tasks.length >= 2 ? 5 : tasks.length === 1 ? 3 : 0;
  categories.push({
    key: 'tasks',
    label: 'Pending Tasks Documentation',
    score: Math.min(10, Math.round(summaryTaskPts + linkedTaskPts)),
    maxScore: 10,
    notes: `Evaluates pending task summary and ${tasks.length} linked project task record(s).`,
  });

  // 5. Unresolved Issues Documentation (10)
  const issueSummaryPts = textScore(sections.unresolvedBugsSummary, 30, 5);
  let linkedIssuePts = 0;
  if (issues.length > 0) {
    const openIssues = issues.filter((i) => i.status !== 'resolved');
    const documentedNotes = openIssues.filter(
      (i) => String(i.troubleshootingNotes || '').trim().length >= 15
    ).length;
    const noteRatio = openIssues.length === 0 ? 1 : documentedNotes / openIssues.length;
    linkedIssuePts = Math.round((2 + noteRatio * 3) * 10) / 10;
  }
  categories.push({
    key: 'issues',
    label: 'Unresolved Issues Documentation',
    score: Math.min(10, Math.round(issueSummaryPts + linkedIssuePts)),
    maxScore: 10,
    notes: `Evaluates bug summary and troubleshooting notes across ${issues.length} issue record(s).`,
  });

  // 6. Testing Instructions (10)
  const testPts = textScore(sections.testingInstructions, 50, 10);
  categories.push({
    key: 'testing',
    label: 'Testing Instructions',
    score: Math.min(10, Math.round(testPts)),
    maxScore: 10,
    notes: 'Measures documented test commands, verification steps, and coverage gaps.',
  });

  // 7. Resources & Security Hygiene (5)
  const hasLinks =
    Boolean(project.repositoryUrl) ||
    (Array.isArray(sections.importantResources) && sections.importantResources.length > 0);
  const resourcePts = hasLinks ? 3 : 0;
  const hygienePts = secretWarnings.length === 0 ? 2 : 0;
  categories.push({
    key: 'hygiene',
    label: 'Resources & Security Hygiene',
    score: resourcePts + hygienePts,
    maxScore: 5,
    notes:
      secretWarnings.length === 0
        ? hasLinks
          ? 'Repository/resources linked and zero secret leaks detected.'
          : 'Zero secret leaks detected. Add repository or documentation links for full points.'
        : `${secretWarnings.length} potential secret warning(s) detected — deducted 2 hygiene points.`,
  });

  const overall = Math.min(
    100,
    categories.reduce((sum, cat) => sum + cat.score, 0)
  );

  const explanation =
    overall >= 80
      ? 'Strong documentation readiness — an incoming developer can onboard with minimal friction.'
      : overall >= 55
        ? 'Moderate readiness — key technical sections exist, but several gaps should be filled before acceptance.'
        : 'Low readiness — critical setup, architecture, or operational documentation is missing.';

  return {
    overall,
    categories,
    explanation,
    calculatedAt: new Date(),
  };
}

module.exports = { calculateReadinessScore };
