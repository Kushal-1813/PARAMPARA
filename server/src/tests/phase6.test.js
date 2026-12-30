const test = require('node:test');
const assert = require('node:assert/strict');

const {
  buildChunksFromProjectData,
  rankChunksForQuestion,
} = require('../services/ragRetrievalService');
const { Dependency } = require('../models/Dependency');

test('buildChunksFromProjectData and rankChunksForQuestion isolate and prioritize relevant context', () => {
  const chunks = buildChunksFromProjectData({
    handovers: [
      {
        _id: 'h1',
        title: 'Billing Handover',
        sections: {
          localSetupInstructions: 'Run npm install and npm run dev:server to start Express locally.',
          databaseInformation: 'MongoDB database parampara stores invoices and billing plans.',
        },
      },
    ],
    modules: [
      {
        _id: 'm1',
        name: 'Auth Service',
        category: 'auth',
        status: 'completed',
        isCritical: true,
        description: 'Handles JWT HTTP-only cookies and RBAC checks.',
        technologies: ['jsonwebtoken', 'bcryptjs'],
        owner: { name: 'Priya' },
      },
    ],
    issues: [
      {
        _id: 'i1',
        title: 'Webhook timeout',
        severity: 'high',
        status: 'open',
        description: 'Stripe webhook retries fail if signature header is missing.',
      },
    ],
  });

  const setupHits = rankChunksForQuestion('How do I run this project locally?', chunks, 3);
  assert.ok(setupHits.length > 0);
  assert.ok(setupHits[0].section.toLowerCase().includes('setup'));

  const authHits = rankChunksForQuestion('Which module handles authentication?', chunks, 3);
  assert.equal(authHits[0].sourceType, 'module');
  assert.equal(authHits[0].title, 'Auth Service');

  const bugHits = rankChunksForQuestion('What bugs remain unresolved?', chunks, 3);
  assert.equal(bugHits[0].sourceType, 'issue');
});

test('buildChunksFromProjectData indexes full Project code guide, components, papers, and upgrades', () => {
  const chunks = buildChunksFromProjectData({
    project: {
      _id: 'p1',
      title: 'Smart Weather Station',
      code: 'ELX-101',
      domain: 'electronics',
      status: 'completed',
      progress: 78,
      description: 'Reads temperature and air quality.',
      codeDescription: 'ESP32 reads BME280 via I2C pins 21 and 22.',
      technologies: ['ESP32', 'MQTT'],
      components: [{ name: 'BME280 Sensor', category: 'sensor', quantity: 1, unitCost: 340, vendorName: 'Robu.in' }],
      literatureSurvey: [{ title: 'IoT Air Monitoring', year: '2024', authors: 'R. Kumar', summary: 'Compares MQ-135 drift.' }],
      upgradeIdeas: ['Add solar panel charging'],
    },
  });

  const partsHit = rankChunksForQuestion('Which components do I need to buy?', chunks, 2);
  assert.equal(partsHit[0].sourceType, 'project');
  assert.ok(partsHit.some((c) => c.section.includes('Components')));

  const codeHit = rankChunksForQuestion('Explain the BME280 I2C code structure', chunks, 2);
  assert.ok(codeHit.some((c) => c.section.includes('Code & Build Guide')));
});

test('Dependency model prevents self-loop connections', async () => {
  const dep = new Dependency({
    project: '507f1f77bcf86cd799439011',
    sourceModule: '507f1f77bcf86cd799439012',
    targetModule: '507f1f77bcf86cd799439012',
    createdBy: '507f1f77bcf86cd799439013',
  });
  await assert.rejects(() => dep.validate(), /cannot depend on itself/i);
});
