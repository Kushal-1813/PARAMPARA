/**
 * Generates a clean downloadable Markdown report for any project.
 */
export function downloadProjectReport(project, tasks = [], issues = []) {
  const parts = project.components || [];
  const totalCost = parts.reduce(
    (sum, c) => sum + (Number(c.unitCost) || 0) * (Number(c.quantity) || 1),
    0
  );

  const prev = project.previousHolderContact || {};
  const lines = [
    `# ${project.title} (${project.code})`,
    '',
    `- **Domain:** ${project.domain || 'software'}`,
    `- **Year:** ${project.yearLabel || '—'}`,
    `- **Status:** ${project.status}`,
    `- **Completion:** ${project.progress}%`,
    project.repositoryUrl ? `- **Repository:** ${project.repositoryUrl}` : null,
    totalCost > 0 ? `- **Estimated Component Cost:** INR ${totalCost.toLocaleString('en-IN')}` : null,
    '',
    '## Project Holders',
    `- **Current Holder:** ${project.adoptionDetails?.fullName || project.incomingDeveloper?.name || 'Unassigned'}`,
    `- **Previous Holder:** ${prev.fullName || project.outgoingDeveloper?.name || 'None'}`,
    prev.email ? `- **Previous Holder Email:** ${prev.email}` : null,
    prev.phone ? `- **Previous Holder Phone:** ${prev.phone}` : null,
    prev.institution ? `- **Institution:** ${prev.institution}` : null,
    prev.availability ? `- **Best Availability:** ${prev.availability}` : null,
    '',
    '## Complete Summary',
    project.description || '—',
    project.objectives ? `\n**Objective:** ${project.objectives}` : null,
    '',
    '## Literature Survey Papers',
    ...(project.literatureSurvey?.length
      ? project.literatureSurvey.map(
          (p) =>
            `- **${p.title}**${p.year ? ` (${p.year})` : ''}${p.authors ? ` — ${p.authors}` : ''}${p.venue ? `, *${p.venue}*` : ''}${p.url ? ` | ${p.url}` : ''}${p.summary ? `\n  ${p.summary}` : ''}`
        )
      : ['- None documented.']),
    '',
    '## Tools & Components Used',
    project.technologies?.length ? `- **Tech / Tools:** ${project.technologies.join(', ')}` : null,
    ...(parts.length
      ? parts.map(
          (c) =>
            `- **${c.name}** (${c.category}) — Qty: ${c.quantity} | Cost: INR ${c.unitCost} | Vendor: ${c.vendorName || 'N/A'}${c.purchaseUrl ? ` | ${c.purchaseUrl}` : ''}${c.notes ? ` | ${c.notes}` : ''}`
        )
      : ['- No components listed.']),
    '',
    '## Complete Code & Build Guide',
    '```text',
    project.codeDescription || 'Not documented.',
    '```',
    '',
    '## Proposed Enhancements',
    ...(project.upgradeIdeas?.length
      ? project.upgradeIdeas.map((idea, idx) => `${idx + 1}. ${idea}`)
      : ['- None listed.']),
    '',
    '## Tasks',
    ...(tasks.length
      ? tasks.map((t) => `- [${t.status === 'completed' ? 'x' : ' '}] ${t.title} (${t.priority})`)
      : ['- No tasks listed.']),
    '',
    '## Open Issues',
    ...(issues.length
      ? issues.map(
          (i) =>
            `- **[${i.severity}] ${i.title}**: ${i.description}${i.troubleshootingNotes ? ` (Resolution: ${i.troubleshootingNotes})` : ''}`
        )
      : ['- No open issues reported.']),
    '',
    '---',
    'Exported from PARAMPARA — Engineering Project Continuity Platform',
  ];

  const markdown = lines.filter((l) => l !== null).join('\n');
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.code.toLowerCase()}-report.md`;
  a.click();
  URL.revokeObjectURL(url);
}
