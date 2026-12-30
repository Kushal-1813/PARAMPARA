/**
 * Project-Isolated RAG Retrieval Service (MongoDB-only — zero extra vector DB).
 * Builds ranked source chunks strictly from approved documentation belonging to ONE projectId.
 */
const STOP_WORDS = new Set([
  'the', 'is', 'are', 'a', 'an', 'of', 'to', 'in', 'for', 'and', 'or', 'on', 'with',
  'how', 'what', 'which', 'where', 'when', 'who', 'why', 'do', 'does', 'i', 'this',
  'that', 'be', 'can', 'should', 'we', 'my', 'our', 'about', 'from', 'by', 'it',
]);

function tokenize(text = '') {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

function buildChunksFromProjectData({
  project = null,
  handovers = [],
  documents = [],
  modules = [],
  issues = [],
  tasks = [],
}) {
  const chunks = [];

  // Core multi-domain Project metadata (summary, code guide, tech stack, parts, papers, upgrades)
  if (project && project._id) {
    chunks.push({
      sourceType: 'project',
      sourceId: project._id,
      title: project.title,
      section: 'Project Overview & Progress',
      text: [
        `Title: ${project.title} (${project.code})`,
        `Domain: ${project.domain || 'software'} | Status: ${project.status} | Completion: ${project.progress ?? 0}%`,
        project.description ? `Summary: ${project.description}` : '',
        project.objectives ? `Objectives: ${project.objectives}` : '',
        project.technologies?.length ? `Tech / Tools Used: ${project.technologies.join(', ')}` : '',
        project.repositoryUrl ? `Repository: ${project.repositoryUrl}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    });

    if (project.codeDescription && project.codeDescription.trim().length >= 10) {
      chunks.push({
        sourceType: 'project',
        sourceId: project._id,
        title: project.title,
        section: 'Complete Code & Build Guide',
        text: project.codeDescription.trim().slice(0, 3500),
      });
    }

    if (Array.isArray(project.components) && project.components.length > 0) {
      chunks.push({
        sourceType: 'project',
        sourceId: project._id,
        title: project.title,
        section: 'Components & Purchase Details',
        text: project.components
          .map(
            (c) =>
              `${c.name} (${c.category}) — Qty: ${c.quantity}, Unit Cost: INR ${c.unitCost}, Vendor: ${c.vendorName || 'N/A'}${c.purchaseUrl ? `, Link: ${c.purchaseUrl}` : ''}${c.notes ? `, Notes: ${c.notes}` : ''}`
          )
          .join('\n'),
      });
    }

    if (Array.isArray(project.literatureSurvey) && project.literatureSurvey.length > 0) {
      chunks.push({
        sourceType: 'project',
        sourceId: project._id,
        title: project.title,
        section: 'Literature Survey Papers',
        text: project.literatureSurvey
          .map(
            (p) =>
              `"${p.title}" (${p.year || 'N/A'}) by ${p.authors || 'Unknown'} [${p.venue || ''}] — ${p.summary || ''}`
          )
          .join('\n'),
      });
    }

    if (Array.isArray(project.upgradeIdeas) && project.upgradeIdeas.length > 0) {
      chunks.push({
        sourceType: 'project',
        sourceId: project._id,
        title: project.title,
        section: 'Proposed Enhancements & Upgrades',
        text: project.upgradeIdeas.map((idea, idx) => `${idx + 1}. ${idea}`).join('\n'),
      });
    }
  }

  // Handover structured sections
  for (const h of handovers) {
    const sections = h.sections?.toObject ? h.sections.toObject() : h.sections || {};
    for (const [key, value] of Object.entries(sections)) {
      let text = '';
      if (typeof value === 'string') {
        text = value.trim();
      } else if (Array.isArray(value) && value.length > 0) {
        text = value
          .map((item) => (typeof item === 'string' ? item : JSON.stringify(item)))
          .join('\n');
      }
      if (text.length >= 10) {
        chunks.push({
          sourceType: 'handover',
          sourceId: h._id,
          title: h.title,
          section: key.replace(/([A-Z])/g, ' $1').trim(),
          text: text.slice(0, 2000),
        });
      }
    }
  }

  // Approved uploaded documents
  for (const doc of documents) {
    const extSections = doc.aiExtraction?.sections || {};
    for (const [key, value] of Object.entries(extSections)) {
      const text = Array.isArray(value) ? value.join(', ') : String(value || '').trim();
      if (text.length >= 10) {
        chunks.push({
          sourceType: 'document',
          sourceId: doc._id,
          title: doc.originalName,
          section: `Approved Extraction: ${key.replace(/([A-Z])/g, ' $1').trim()}`,
          text: text.slice(0, 1800),
        });
      }
    }

    if (doc.extractedText && doc.extractedText.length >= 20) {
      // Split long text into manageable ~1200-char windows
      const paragraphs = doc.extractedText.slice(0, 18000).match(/[\s\S]{1,1200}(?:\n|$)/g) || [];
      paragraphs.forEach((part, idx) => {
        if (part.trim().length >= 20) {
          chunks.push({
            sourceType: 'document',
            sourceId: doc._id,
            title: doc.originalName,
            section: `Excerpt ${idx + 1}`,
            text: part.trim(),
          });
        }
      });
    }
  }

  // Architecture modules
  for (const m of modules) {
    const summary = [
      `Module: ${m.name} (${m.category}, status: ${m.status}${m.isCritical ? ', CRITICAL' : ''})`,
      m.description ? `Description: ${m.description}` : '',
      m.technologies?.length ? `Technologies: ${m.technologies.join(', ')}` : '',
      m.owner?.name ? `Owner: ${m.owner.name}` : 'Owner: Unassigned',
    ]
      .filter(Boolean)
      .join('\n');
    chunks.push({
      sourceType: 'module',
      sourceId: m._id,
      title: m.name,
      section: 'Architecture Module',
      text: summary,
    });
  }

  // Unresolved & documented issues
  for (const issue of issues) {
    const summary = [
      `Issue: ${issue.title} (severity: ${issue.severity}, status: ${issue.status})`,
      `Description: ${issue.description}`,
      issue.troubleshootingNotes ? `Troubleshooting: ${issue.troubleshootingNotes}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    chunks.push({
      sourceType: 'issue',
      sourceId: issue._id,
      title: issue.title,
      section: 'Project Issue',
      text: summary,
    });
  }

  // Project tasks
  for (const task of tasks) {
    const summary = [
      `Task: ${task.title} (status: ${task.status}, priority: ${task.priority})`,
      task.description ? `Details: ${task.description}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    chunks.push({
      sourceType: 'task',
      sourceId: task._id,
      title: task.title,
      section: 'Project Task',
      text: summary,
    });
  }

  return chunks;
}

function rankChunksForQuestion(question, chunks, topK = 6) {
  const queryTokens = tokenize(question);
  if (chunks.length === 0) return [];

  const scored = chunks.map((chunk) => {
    const haystack = `${chunk.title} ${chunk.section} ${chunk.text}`.toLowerCase();
    const docTokens = tokenize(haystack);
    const tokenSet = new Set(docTokens);

    let score = 0;
    for (const qt of queryTokens) {
      if (tokenSet.has(qt)) {
        score += 2;
      }
      if (chunk.section.toLowerCase().includes(qt)) {
        score += 3;
      }
      if (chunk.title.toLowerCase().includes(qt)) {
        score += 2;
      }
    }

    // Small domain synonym boosts for common developer handover questions
    const qLower = question.toLowerCase();
    if (qLower.includes('run') || qLower.includes('setup') || qLower.includes('start')) {
      if (chunk.section.toLowerCase().includes('setup')) score += 5;
    }
    if (qLower.includes('deploy')) {
      if (chunk.section.toLowerCase().includes('deploy')) score += 5;
    }
    if (qLower.includes('bug') || qLower.includes('issue') || qLower.includes('error')) {
      if (chunk.sourceType === 'issue' || chunk.section.toLowerCase().includes('bug')) score += 4;
    }
    if (qLower.includes('first') || qLower.includes('pending') || qLower.includes('todo')) {
      if (chunk.sourceType === 'task' || chunk.section.toLowerCase().includes('pending')) score += 4;
    }
    if (qLower.includes('auth') || qLower.includes('login') || qLower.includes('jwt')) {
      if (haystack.includes('auth') || haystack.includes('jwt')) score += 3;
    }
    if (qLower.includes('database') || qLower.includes('mongo') || qLower.includes('schema')) {
      if (chunk.section.toLowerCase().includes('database')) score += 5;
    }

    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const matching = scored.filter((item) => item.score > 0).slice(0, topK);
  if (matching.length > 0) return matching.map((item) => item.chunk);

  // Return top few handover overview chunks so Gemini can honestly confirm absence
  return chunks.slice(0, Math.min(3, topK));
}

module.exports = {
  tokenize,
  buildChunksFromProjectData,
  rankChunksForQuestion,
};
