const { env } = require('../config/env');
const AppError = require('../utils/AppError');

const EXTRACTION_KEYS = [
  'projectOverview',
  'technologies',
  'architecture',
  'modules',
  'dependencies',
  'setupInstructions',
  'deploymentProcedures',
  'databaseDetails',
  'technicalDecisions',
  'knownLimitations',
  'implementationDetails',
  'pendingWork',
];

function isGeminiConfigured() {
  return Boolean(env.geminiApiKey && !env.geminiApiKey.includes('your_gemini'));
}

function safeParseJsonFromText(text = '') {
  const trimmed = text.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(unfenced);
  } catch {
    const start = unfenced.indexOf('{');
    const end = unfenced.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(unfenced.slice(start, end + 1));
    }
    throw new AppError('Gemini returned an unreadable JSON payload.', 502, 'AI_PARSE_ERROR');
  }
}

async function generateGeminiContent({ systemInstruction, prompt, jsonMode = false }) {
  if (!isGeminiConfigured()) {
    throw new AppError(
      'Gemini AI is not configured on the backend. Add GEMINI_API_KEY in server/.env to enable AI features.',
      503,
      'AI_NOT_CONFIGURED'
    );
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.geminiModel
  )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.2,
      ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  };

  if (systemInstruction) {
    body.systemInstruction = {
      parts: [{ text: systemInstruction }],
    };
  }

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45000),
    });
  } catch (err) {
    throw new AppError(
      `Unable to reach the Gemini AI service (${err.name === 'TimeoutError' ? 'request timed out' : 'network error'}). Please try again later.`,
      503,
      'AI_SERVICE_UNAVAILABLE'
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const detail = payload?.error?.message || `HTTP ${response.status}`;
    throw new AppError(
      `Gemini AI request failed: ${detail}`,
      response.status === 429 ? 429 : 502,
      'AI_REQUEST_FAILED'
    );
  }

  const text = payload?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('\n') || '';
  if (!text.trim()) {
    throw new AppError('Gemini returned an empty response. Please try again.', 502, 'AI_EMPTY_RESPONSE');
  }

  return { text, model: env.geminiModel };
}

function normalizeExtractionObject(raw = {}) {
  const normalized = {};
  for (const key of EXTRACTION_KEYS) {
    if (key === 'technologies') {
      normalized[key] = Array.isArray(raw[key])
        ? [...new Set(raw[key].map((item) => String(item).trim()).filter(Boolean))].slice(0, 40)
        : typeof raw[key] === 'string'
          ? [...new Set(raw[key].split(',').map((s) => s.trim()).filter(Boolean))].slice(0, 40)
          : [];
    } else {
      normalized[key] = typeof raw[key] === 'string' ? raw[key].trim() : '';
    }
  }
  return normalized;
}

async function extractKnowledgeFromText(extractedText) {
  const systemInstruction =
    'You are an expert technical documentation analyst for PARAMPARA. Extract ONLY facts explicitly present in the supplied document. Never invent missing details, URLs, credentials, or setup steps. If a section is not mentioned in the document, leave it as an empty string (or empty array for technologies). Never reproduce real passwords, tokens, or API keys — replace any secret-like value with "[REDACTED]". Return strictly valid JSON.';

  const prompt = `Analyse the technical document below and extract structured handover knowledge into a JSON object with these EXACT keys:
- projectOverview (string)
- technologies (array of strings)
- architecture (string)
- modules (string)
- dependencies (string)
- setupInstructions (string)
- deploymentProcedures (string)
- databaseDetails (string)
- technicalDecisions (string)
- knownLimitations (string)
- implementationDetails (string)
- pendingWork (string)

Document text:
"""
${extractedText.slice(0, 45000)}
"""`;

  const { text, model } = await generateGeminiContent({
    systemInstruction,
    prompt,
    jsonMode: true,
  });

  const parsed = safeParseJsonFromText(text);
  return {
    model,
    sections: normalizeExtractionObject(parsed),
  };
}

module.exports = {
  isGeminiConfigured,
  generateGeminiContent,
  extractKnowledgeFromText,
  normalizeExtractionObject,
  safeParseJsonFromText,
};
