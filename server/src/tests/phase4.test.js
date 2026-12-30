const test = require('node:test');
const assert = require('node:assert/strict');

const { env } = require('../config/env');
const { scanTextForSecrets, scanHandoverSections } = require('../services/secretScannerService');
const {
  isGeminiConfigured,
  extractKnowledgeFromText,
  normalizeExtractionObject,
  safeParseJsonFromText,
} = require('../services/geminiService');

test('scanTextForSecrets detects MongoDB credentials, API keys, and passwords without leaking values', () => {
  const sample = [
    'MONGODB_URI=mongodb+srv://admin:SuperSecret123@cluster0.mongodb.net/parampara',
    'API_KEY=AIzaSyDUMMYTESTKEY1234567890ABCDEFGHIJKL',
    'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.abc.def',
    'SAFE_EXAMPLE=your_placeholder_value',
  ].join('\n');

  const warnings = scanTextForSecrets(sample);
  assert.ok(warnings.some((w) => w.patternType === 'MongoDB URI with Credentials'));
  assert.ok(warnings.some((w) => w.patternType === 'Google / Gemini API Key'));
  assert.ok(warnings.some((w) => w.patternType === 'Bearer Token'));
  assert.equal(JSON.stringify(warnings).includes('SuperSecret123'), false);
});

test('scanHandoverSections flags field name and line hint', () => {
  const findings = scanHandoverSections({
    environmentConfiguration: 'password=MyActualProdPassword123',
    projectOverview: 'Clean documentation with zero secrets.',
  });
  assert.equal(findings.length, 1);
  assert.equal(findings[0].field, 'environmentConfiguration');
});

test('geminiService fails explicitly with 503 when GEMINI_API_KEY is missing', async () => {
  const originalKey = env.geminiApiKey;
  env.geminiApiKey = '';
  try {
    assert.equal(isGeminiConfigured(), false);
    await assert.rejects(
      () => extractKnowledgeFromText('Some valid engineering handover documentation text.'),
      (err) => err.statusCode === 503 && err.code === 'AI_NOT_CONFIGURED'
    );
  } finally {
    env.geminiApiKey = originalKey;
  }
});

test('safeParseJsonFromText handles fenced JSON and normalizeExtractionObject enforces schema', () => {
  const parsed = safeParseJsonFromText(
    '```json\n{"projectOverview":"Billing app","technologies":"React, Node, React"}\n```'
  );
  const normalized = normalizeExtractionObject(parsed);
  assert.equal(normalized.projectOverview, 'Billing app');
  assert.deepEqual(normalized.technologies, ['React', 'Node']);
  assert.equal(normalized.deploymentProcedures, '');
});
