const mongoose = require('mongoose');
const {
  PROJECT_DOMAINS,
  PROJECT_STATUSES,
  PROJECT_PRIORITIES,
  COMPONENT_CATEGORIES,
} = require('../models/Project');

function isValidUrl(value) {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeStringArray(value, maxItems = 30) {
  if (!value) return [];
  const raw = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(',')
      : [];
  return [...new Set(raw.map((s) => (typeof s === 'string' ? s.trim() : '')).filter(Boolean))].slice(
    0,
    maxItems
  );
}

function normalizeUpgradeIdeas(value) {
  if (!value) return [];
  const raw = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(/\r?\n/)
      : [];
  return raw
    .map((s) => (typeof s === 'string' ? s.trim() : ''))
    .filter(Boolean)
    .slice(0, 40);
}

function normalizeTeamMembers(value) {
  if (!value) return [];
  const raw = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(/[,\r\n]+/)
      : [];
  const seen = new Set();
  const result = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().slice(0, 80);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }
  return result;
}

function normalizeComponents(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => item && typeof item.name === 'string' && item.name.trim())
    .slice(0, 80)
    .map((item) => {
      const qty = Number(item.quantity);
      const cost = Number(item.unitCost);
      const rawUrl = typeof item.purchaseUrl === 'string' ? item.purchaseUrl.trim() : '';
      return {
        name: item.name.trim().slice(0, 140),
        category: COMPONENT_CATEGORIES.includes(item.category) ? item.category : 'electronic',
        quantity: Number.isFinite(qty) && qty >= 1 ? Math.round(qty) : 1,
        unitCost: Number.isFinite(cost) && cost >= 0 ? Math.round(cost * 100) / 100 : 0,
        currency:
          typeof item.currency === 'string' && item.currency.trim()
            ? item.currency.trim().toUpperCase().slice(0, 8)
            : 'INR',
        vendorName: typeof item.vendorName === 'string' ? item.vendorName.trim().slice(0, 120) : '',
        purchaseUrl: isValidUrl(rawUrl) ? rawUrl.slice(0, 500) : '',
        notes: typeof item.notes === 'string' ? item.notes.trim().slice(0, 400) : '',
      };
    });
}

function normalizeLiteratureSurvey(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => item && typeof item.title === 'string' && item.title.trim())
    .slice(0, 30)
    .map((item) => {
      const rawUrl = typeof item.url === 'string' ? item.url.trim() : '';
      return {
        title: item.title.trim().slice(0, 220),
        authors: typeof item.authors === 'string' ? item.authors.trim().slice(0, 200) : '',
        year: typeof item.year === 'string' || typeof item.year === 'number' ? String(item.year).trim().slice(0, 10) : '',
        venue: typeof item.venue === 'string' ? item.venue.trim().slice(0, 160) : '',
        url: isValidUrl(rawUrl) ? rawUrl.slice(0, 500) : '',
        summary: typeof item.summary === 'string' ? item.summary.trim().slice(0, 600) : '',
      };
    });
}

function validateProjectInput(body = {}, { isUpdate = false } = {}) {
  const errors = [];
  const data = {};

  if (!isUpdate || body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (title.length < 3 || title.length > 120) {
      errors.push({ field: 'title', message: 'Project title must be between 3 and 120 characters.' });
    } else {
      data.title = title;
    }
  }

  if (!isUpdate || body.code !== undefined) {
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (!/^[A-Z0-9-]{2,20}$/.test(code)) {
      errors.push({
        field: 'code',
        message: 'Project code must be 2–20 uppercase letters, numbers, or hyphens (e.g. PRM-101).',
      });
    } else {
      data.code = code;
    }
  }

  if (body.domain !== undefined) {
    if (!PROJECT_DOMAINS.includes(body.domain)) {
      errors.push({ field: 'domain', message: 'Invalid project domain.' });
    } else {
      data.domain = body.domain;
    }
  }

  if (body.yearLabel !== undefined) {
    data.yearLabel = typeof body.yearLabel === 'string' ? body.yearLabel.trim().slice(0, 30) : '';
  }

  if (!isUpdate || body.description !== undefined) {
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (description.length < 10) {
      errors.push({
        field: 'description',
        message: 'Project description must be at least 10 characters.',
      });
    } else {
      data.description = description;
    }
  }

  if (body.objectives !== undefined) {
    data.objectives = typeof body.objectives === 'string' ? body.objectives.trim() : '';
  }

  if (body.codeDescription !== undefined) {
    data.codeDescription =
      typeof body.codeDescription === 'string' ? body.codeDescription.trim().slice(0, 10000) : '';
  }

  if (body.upgradeIdeas !== undefined) {
    data.upgradeIdeas = normalizeUpgradeIdeas(body.upgradeIdeas);
  }

  if (body.components !== undefined) {
    data.components = normalizeComponents(body.components);
  }

  if (body.literatureSurvey !== undefined) {
    data.literatureSurvey = normalizeLiteratureSurvey(body.literatureSurvey);
  }

  if (!isUpdate || body.startDate !== undefined) {
    const start = new Date(body.startDate);
    if (!body.startDate || Number.isNaN(start.getTime())) {
      errors.push({ field: 'startDate', message: 'Please provide a valid project start date.' });
    } else {
      data.startDate = start;
    }
  }

  if (body.endDate !== undefined) {
    if (!body.endDate) {
      data.endDate = null;
    } else {
      const end = new Date(body.endDate);
      if (Number.isNaN(end.getTime())) {
        errors.push({ field: 'endDate', message: 'Please provide a valid target end date.' });
      } else {
        data.endDate = end;
      }
    }
  }

  if (data.startDate && data.endDate && data.endDate < data.startDate) {
    errors.push({ field: 'endDate', message: 'Target end date cannot be earlier than start date.' });
  }

  if (body.status !== undefined) {
    if (!PROJECT_STATUSES.includes(body.status)) {
      errors.push({ field: 'status', message: 'Invalid project status.' });
    } else {
      data.status = body.status;
    }
  }

  if (body.priority !== undefined) {
    if (!PROJECT_PRIORITIES.includes(body.priority)) {
      errors.push({ field: 'priority', message: 'Invalid project priority.' });
    } else {
      data.priority = body.priority;
    }
  }

  if (body.progress !== undefined) {
    const progress = Number(body.progress);
    if (Number.isNaN(progress) || progress < 0 || progress > 100) {
      errors.push({ field: 'progress', message: 'Progress must be a number between 0 and 100.' });
    } else {
      data.progress = Math.round(progress);
    }
  }

  if (body.technologies !== undefined) {
    data.technologies = normalizeStringArray(body.technologies);
  }

  if (!isUpdate || body.teamMembers !== undefined) {
    const team = normalizeTeamMembers(body.teamMembers);
    if (team.length < 2) {
      errors.push({
        field: 'teamMembers',
        message: 'Each project must include at least 2 unique team member names.',
      });
    } else if (team.length > 4) {
      errors.push({
        field: 'teamMembers',
        message: 'A project can include at most 4 team members.',
      });
    } else {
      data.teamMembers = team;
    }
  }

  if (body.repositoryUrl !== undefined) {
    const url = typeof body.repositoryUrl === 'string' ? body.repositoryUrl.trim() : '';
    if (!isValidUrl(url)) {
      errors.push({ field: 'repositoryUrl', message: 'Repository URL must start with http:// or https://.' });
    } else {
      data.repositoryUrl = url;
    }
  }

  for (const field of ['outgoingDeveloper', 'incomingDeveloper']) {
    if (body[field] !== undefined) {
      if (!body[field]) {
        data[field] = null;
      } else if (!mongoose.Types.ObjectId.isValid(body[field])) {
        errors.push({ field, message: `Invalid user ID for ${field}.` });
      } else {
        data[field] = body[field];
      }
    }
  }

  return { errors, data };
}

module.exports = {
  validateProjectInput,
  isValidUrl,
  normalizeStringArray,
  normalizeUpgradeIdeas,
  normalizeTeamMembers,
  normalizeComponents,
  normalizeLiteratureSurvey,
};
