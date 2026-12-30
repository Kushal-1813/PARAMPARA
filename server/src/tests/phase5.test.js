const test = require('node:test');
const assert = require('node:assert/strict');

const { evaluateCompleteness } = require('../services/completenessService');
const { calculateReadinessScore } = require('../services/readinessScoreService');
const { detectKnowledgeGaps } = require('../services/riskDetectionService');

const COMPLETE_SECTIONS = {
  projectOverview: 'PARAMPARA is an AI-powered project handover and knowledge continuity platform built on MERN.',
  projectObjectives: 'Eliminate technical knowledge loss during developer transitions across engineering teams.',
  currentDevelopmentStatus: 'Core APIs and React UI complete; preparing final testing and cloud deployment.',
  technologiesAndFrameworks: ['MongoDB', 'Express.js', 'React.js', 'Node.js'],
  technicalArchitecture: 'Clean 3-tier MERN architecture with JWT cookie middleware, service layer, and Mongoose ODM.',
  databaseInformation: 'MongoDB database named parampara with 15 collections, ObjectId refs, and compound indexes.',
  apiDocumentation: 'REST APIs under /api/auth, /api/projects, /api/handovers, /api/documents using JSON envelopes.',
  localSetupInstructions: 'Copy server/.env.example to server/.env, install packages, run npm run seed and dev servers.',
  environmentConfiguration: 'MONGODB_URI=placeholder\nJWT_SECRET=placeholder\nGEMINI_API_KEY=placeholder',
  deploymentInstructions: 'Build client via vite build, deploy Express API with production env vars, verify /api/health.',
  knownLimitations: 'OCR is not supported for image-only scanned PDFs.',
  recommendations: 'Review dependency map and open high-severity issues during week one onboarding.',
  pendingTasksSummary: 'Add remaining integration test coverage and configure Atlas backup schedule.',
  unresolvedBugsSummary: 'Minor Safari cookie timeout documented under issues with SameSite workaround.',
  testingInstructions: 'Run npm --prefix server test and verify production bundle via npm --prefix client run build.',
  importantResources: [{ label: 'Architecture Spec', url: 'https://example.com/spec', type: 'documentation' }],
  technicalDecisions: [
    { decision: 'HTTP-only cookies', rationale: 'Protects JWT against XSS', impact: 'CORS credentials enabled' },
    { decision: 'Deterministic scoring', rationale: 'Transparent and auditable', impact: 'Zero AI score drift' },
  ],
};

test('evaluateCompleteness distinguishes empty vs complete handovers', () => {
  const empty = evaluateCompleteness({ sections: {} });
  assert.equal(empty.percentage, 0);
  assert.equal(empty.completedSections.length, 0);
  assert.ok(empty.missingSections.length > 8);

  const full = evaluateCompleteness({ sections: COMPLETE_SECTIONS });
  assert.equal(full.percentage, 100);
  assert.equal(full.missingSections.length, 0);
});

test('calculateReadinessScore produces explainable 0–100 score and penalizes secrets', () => {
  const low = calculateReadinessScore({ sections: {} });
  assert.ok(low.overall <= 5);
  assert.equal(low.categories.reduce((s, c) => s + c.maxScore, 0), 100);

  const cleanFull = calculateReadinessScore({
    sections: COMPLETE_SECTIONS,
    project: { repositoryUrl: 'https://github.com/org/parampara' },
    tasks: [{ status: 'pending' }, { status: 'completed' }],
    issues: [{ status: 'open', troubleshootingNotes: 'Check SameSite cookie settings for localhost vs https.' }],
    modules: [{ owner: 'user1' }],
    dependencies: [{ sourceModule: 'a', targetModule: 'b' }],
    secretWarnings: [],
  });
  assert.equal(cleanFull.overall, 100);

  const withSecretLeak = calculateReadinessScore({
    sections: COMPLETE_SECTIONS,
    project: { repositoryUrl: 'https://github.com/org/parampara' },
    tasks: [{ status: 'pending' }, { status: 'completed' }],
    issues: [{ status: 'open', troubleshootingNotes: 'Check SameSite cookie settings for localhost vs https.' }],
    modules: [{ owner: 'user1' }],
    dependencies: [{ sourceModule: 'a', targetModule: 'b' }],
    secretWarnings: [{ patternType: 'API Key' }],
  });
  assert.equal(withSecretLeak.overall, 98);
});

test('detectKnowledgeGaps flags concrete risks and preserves resolved state by ruleKey', () => {
  const firstScan = detectKnowledgeGaps({
    sections: {},
    issues: [{ title: 'Crash on upload', status: 'open', severity: 'high', troubleshootingNotes: '' }],
    secretWarnings: [{ patternType: 'Bearer Token' }],
  });
  assert.ok(firstScan.some((r) => r.ruleKey === 'SECURITY_SECRETS_DETECTED' && r.severity === 'critical'));
  assert.ok(firstScan.some((r) => r.ruleKey === 'UNEXPLAINED_OPEN_BUGS'));
  assert.ok(firstScan.some((r) => r.ruleKey === 'MISSING_LOCAL_SETUP'));

  // Simulate user resolving deployment gap
  const resolvedList = firstScan.map((r) =>
    r.ruleKey === 'MISSING_DEPLOYMENT_DOCS'
      ? { ...r, status: 'resolved', resolutionNote: 'Hosted guide shared in Confluence' }
      : r
  );

  const secondScan = detectKnowledgeGaps({
    sections: {},
    issues: [],
    secretWarnings: [],
    existingGaps: resolvedList,
  });
  const deployGap = secondScan.find((r) => r.ruleKey === 'MISSING_DEPLOYMENT_DOCS');
  assert.equal(deployGap.status, 'resolved');
  assert.equal(deployGap.resolutionNote, 'Hosted guide shared in Confluence');
});
