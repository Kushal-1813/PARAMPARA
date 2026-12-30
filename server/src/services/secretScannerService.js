/**
 * Deterministic secret-leak scanner.
 * Flags suspicious credential patterns WITHOUT ever storing or returning the matched raw secret.
 */
const SECRET_RULES = [
  {
    patternType: 'Private Key Block',
    regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g,
  },
  {
    patternType: 'MongoDB URI with Credentials',
    regex: /mongodb(?:\+srv)?:\/\/[^/\s:@]+:[^@\s]+@/g,
  },
  {
    patternType: 'AWS Access Key ID',
    regex: /\bAKIA[0-9A-Z]{16}\b/g,
  },
  {
    patternType: 'Google / Gemini API Key',
    regex: /\bAIza[0-9A-Za-z\-_]{30,}\b/g,
  },
  {
    patternType: 'OpenAI / Generic Secret Key',
    regex: /\bsk-[A-Za-z0-9]{20,}\b/g,
  },
  {
    patternType: 'Bearer Token',
    regex: /Bearer\s+[A-Za-z0-9\-._~+/]+=*/g,
  },
  {
    patternType: 'Hardcoded Password Assignment',
    regex: /\b(?:password|passwd|pwd|jwt_secret|api_secret|client_secret)\s*[:=]\s*["']?(?!<|your_|replace_|example|placeholder|\$\{)[^\s"',;]{8,}/gi,
  },
];

function scanTextForSecrets(text = '') {
  if (typeof text !== 'string' || !text.trim()) return [];
  const warnings = [];
  const lines = text.split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    for (const rule of SECRET_RULES) {
      rule.regex.lastIndex = 0;
      if (rule.regex.test(line)) {
        warnings.push({
          patternType: rule.patternType,
          locationHint: `Line ${i + 1}`,
        });
      }
    }
  }

  // Deduplicate identical pattern + line warnings
  const seen = new Set();
  return warnings.filter((w) => {
    const key = `${w.patternType}:${w.locationHint}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function scanHandoverSections(sections = {}) {
  const findings = [];
  for (const [field, value] of Object.entries(sections || {})) {
    if (typeof value === 'string' && value.trim()) {
      const hits = scanTextForSecrets(value);
      for (const hit of hits) {
        findings.push({
          field,
          patternType: hit.patternType,
          lineHint: hit.locationHint,
          detectedAt: new Date(),
        });
      }
    }
  }
  return findings;
}

module.exports = { scanTextForSecrets, scanHandoverSections };
