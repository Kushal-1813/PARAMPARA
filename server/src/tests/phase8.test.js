const test = require('node:test');
const assert = require('node:assert/strict');

const {
  buildStatusChart,
  computeAverageScore,
  buildProjectHealth,
} = require('../controllers/dashboardController');

test('buildStatusChart includes all 7 handover workflow statuses with exact counts', () => {
  const chart = buildStatusChart([
    { status: 'draft' },
    { status: 'draft' },
    { status: 'submitted' },
    { status: 'accepted' },
  ]);
  assert.equal(chart.length, 7);
  assert.equal(chart.find((r) => r.status === 'draft').count, 2);
  assert.equal(chart.find((r) => r.status === 'submitted').count, 1);
  assert.equal(chart.find((r) => r.status === 'accepted').count, 1);
  assert.equal(chart.find((r) => r.status === 'rejected').count, 0);
});

test('computeAverageScore handles empty and numeric arrays cleanly', () => {
  assert.equal(computeAverageScore([]), 0);
  assert.equal(computeAverageScore([80, 90, 70]), 80);
  assert.equal(computeAverageScore([65, null, undefined, 75]), 70);
});

test('buildProjectHealth classifies healthy, needs_attention, and at_risk projects', () => {
  const projects = [
    { _id: 'p1', code: 'A-1', title: 'Healthy App', status: 'active', priority: 'low', progress: 80 },
    { _id: 'p2', code: 'B-2', title: 'Attention App', status: 'handover_in_progress', priority: 'medium', progress: 60 },
    { _id: 'p3', code: 'C-3', title: 'Risk App', status: 'active', priority: 'critical', progress: 40 },
  ];
  const handovers = [
    { project: 'p1', status: 'accepted', readinessScore: { overall: 92 }, knowledgeGaps: [], updatedAt: new Date() },
    { project: 'p2', status: 'draft', readinessScore: { overall: 50 }, knowledgeGaps: [{ status: 'open' }], updatedAt: new Date() },
  ];
  const issues = [
    { project: 'p3', status: 'open', severity: 'critical' },
  ];

  const health = buildProjectHealth(projects, handovers, issues, []);
  assert.equal(health.find((h) => h.id === 'p1').health, 'healthy');
  assert.equal(health.find((h) => h.id === 'p2').health, 'needs_attention');
  assert.equal(health.find((h) => h.id === 'p3').health, 'at_risk');
});
