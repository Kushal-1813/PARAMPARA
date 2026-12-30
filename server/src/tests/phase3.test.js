const test = require('node:test');
const assert = require('node:assert/strict');

const { validateProjectInput } = require('../validators/projectValidators');
const {
  canTransitionStatus,
  sanitizeHandoverSections,
  validateTaskInput,
  validateIssueInput,
} = require('../validators/handoverValidators');
const { computeChangedSections } = require('../services/handoverVersionService');
const { canUserAccessProject } = require('../middleware/projectAccess');

test('validateProjectInput accepts valid project payload and normalizes code/techs', () => {
  const { errors, data } = validateProjectInput({
    title: 'Cloud Billing Portal',
    code: 'cbp-101',
    description: 'Tracks cloud metering, usage invoices, and Stripe webhooks.',
    startDate: '2026-01-01',
    endDate: '2026-06-30',
    technologies: 'MongoDB, Express.js, React.js, MongoDB',
    repositoryUrl: 'https://github.com/org/cloud-billing',
    teamMembers: ['Aarav Mehta', 'Priya Sharma', 'Aarav Mehta'],
  });
  assert.equal(errors.length, 0);
  assert.equal(data.code, 'CBP-101');
  assert.deepEqual(data.technologies, ['MongoDB', 'Express.js', 'React.js']);
  assert.deepEqual(data.teamMembers, ['Aarav Mehta', 'Priya Sharma']);
});

test('validateProjectInput enforces mandatory 2 to 4 team members', () => {
  const base = {
    title: 'Team Validation Project',
    code: 'TVP-1',
    description: 'Checks minimum and maximum team member rules.',
    startDate: '2026-01-01',
  };
  assert.ok(validateProjectInput({ ...base, teamMembers: ['Only One'] }).errors.some((e) => e.field === 'teamMembers'));
  assert.ok(
    validateProjectInput({ ...base, teamMembers: ['A', 'B', 'C', 'D', 'E'] }).errors.some(
      (e) => e.field === 'teamMembers'
    )
  );
  assert.equal(validateProjectInput({ ...base, teamMembers: ['A', 'B', 'C', 'D'] }).errors.length, 0);
});

test('validateProjectInput rejects endDate earlier than startDate and bad URL', () => {
  const { errors } = validateProjectInput({
    title: 'Bad Dates',
    code: 'BD-1',
    description: 'Testing invalid date ranges in validator.',
    startDate: '2026-05-01',
    endDate: '2026-01-01',
    repositoryUrl: 'ftp://invalid-scheme.local',
  });
  assert.ok(errors.some((e) => e.field === 'endDate'));
  assert.ok(errors.some((e) => e.field === 'repositoryUrl'));
});

test('validateProjectInput sanitizes domain, upgradeIdeas, and hardware components', () => {
  const { errors, data } = validateProjectInput({
    title: 'Smart Weather Node',
    code: 'ELX-101',
    domain: 'electronics',
    description: 'Measures temperature, humidity, and air quality outdoors.',
    startDate: '2026-01-01',
    teamMembers: ['Priya Sharma', 'Karthik Rao'],
    codeDescription: 'Reads BME280 via I2C and publishes JSON over MQTT.',
    upgradeIdeas: 'Add solar panel\n\nAdd LoRaWAN radio\n',
    components: [
      {
        name: 'ESP32 DevKit',
        category: 'electronic',
        quantity: 2,
        unitCost: 420,
        vendorName: 'Robu.in',
        purchaseUrl: 'https://robu.in/product/esp32',
      },
      {
        name: 'Sketchy Link Part',
        category: 'sensor',
        purchaseUrl: 'javascript:alert(1)',
      },
      { name: '   ' },
    ],
  });
  assert.equal(errors.length, 0);
  assert.equal(data.domain, 'electronics');
  assert.deepEqual(data.upgradeIdeas, ['Add solar panel', 'Add LoRaWAN radio']);
  assert.equal(data.components.length, 2);
  assert.equal(data.components[0].purchaseUrl, 'https://robu.in/product/esp32');
  assert.equal(data.components[1].purchaseUrl, '');
});

test('canTransitionStatus enforces the handover state machine strictly', () => {
  assert.equal(canTransitionStatus('draft', 'submitted'), true);
  assert.equal(canTransitionStatus('draft', 'accepted'), false);
  assert.equal(canTransitionStatus('submitted', 'under_review'), true);
  assert.equal(canTransitionStatus('under_review', 'clarification_requested'), true);
  assert.equal(canTransitionStatus('clarification_requested', 'resubmitted'), true);
  assert.equal(canTransitionStatus('clarification_requested', 'accepted'), false);
  assert.equal(canTransitionStatus('resubmitted', 'accepted'), true);
  assert.equal(canTransitionStatus('accepted', 'draft'), false);
  assert.equal(canTransitionStatus('rejected', 'submitted'), false);
});

test('sanitizeHandoverSections trims text and filters invalid resource links', () => {
  const result = sanitizeHandoverSections({
    projectOverview: '  Main billing service  ',
    importantResources: [
      { label: 'API Docs', url: 'https://example.com/docs' },
      { label: 'Bad Link', url: 'javascript:alert(1)' },
    ],
    technicalDecisions: [
      { decision: 'Use HTTP-only cookies', rationale: 'Mitigate XSS risk', impact: 'Requires CORS credentials' },
      { decision: '   ' },
    ],
  });
  assert.equal(result.projectOverview, 'Main billing service');
  assert.equal(result.importantResources.length, 1);
  assert.equal(result.technicalDecisions.length, 1);
});

test('computeChangedSections detects only modified sections', () => {
  const prev = { projectOverview: 'Old', databaseInformation: 'Same' };
  const next = { projectOverview: 'New', databaseInformation: 'Same', testingInstructions: 'Added' };
  const changed = computeChangedSections(prev, next);
  assert.ok(changed.includes('projectOverview'));
  assert.ok(changed.includes('testingInstructions'));
  assert.ok(!changed.includes('databaseInformation'));
});

test('canUserAccessProject enforces admin and project-member scoping', () => {
  const project = {
    createdBy: 'admin1',
    outgoingDeveloper: 'out1',
    incomingDeveloper: 'in1',
    members: [{ user: 'mem1' }],
  };
  assert.equal(canUserAccessProject(project, { id: 'any', role: 'admin' }), true);
  assert.equal(canUserAccessProject(project, { id: 'out1', role: 'outgoing_dev' }), true);
  assert.equal(canUserAccessProject(project, { id: 'in1', role: 'incoming_dev' }), true);
  assert.equal(canUserAccessProject(project, { id: 'mem1', role: 'incoming_dev' }), true);
  assert.equal(canUserAccessProject(project, { id: 'stranger', role: 'incoming_dev' }), false);
});

test('validateTaskInput and validateIssueInput enforce required fields', () => {
  assert.ok(validateTaskInput({ title: 'No' }).errors.length > 0);
  const weekly = validateTaskInput({
    title: 'Write unit tests',
    status: 'pending',
    priority: 'high',
    weekNumber: 3,
    source: 'ai',
  });
  assert.equal(weekly.errors.length, 0);
  assert.equal(weekly.data.weekNumber, 3);
  assert.equal(weekly.data.source, 'ai');
  assert.ok(validateTaskInput({ title: 'Bad week', weekNumber: 99 }).errors.length > 0);
  assert.ok(validateIssueInput({ title: 'Bug', description: 'hi' }).errors.length > 0);
  assert.equal(
    validateIssueInput({
      title: 'Token timeout on Safari',
      description: 'Occurs when SameSite cookies expire prematurely.',
      severity: 'high',
    }).errors.length,
    0
  );
});
