const { HandoverVersion } = require('../models/HandoverVersion');

const SECTION_KEYS = [
  'projectOverview',
  'projectObjectives',
  'currentDevelopmentStatus',
  'completedTasksSummary',
  'pendingTasksSummary',
  'unresolvedBugsSummary',
  'technicalArchitecture',
  'technologiesAndFrameworks',
  'databaseInformation',
  'apiDocumentation',
  'localSetupInstructions',
  'environmentConfiguration',
  'deploymentInstructions',
  'knownLimitations',
  'importantResources',
  'technicalDecisions',
  'recommendations',
  'testingInstructions',
];

function computeChangedSections(prevSections = {}, nextSections = {}) {
  const changed = [];
  for (const key of SECTION_KEYS) {
    const prevVal = JSON.stringify(prevSections?.[key] ?? '');
    const nextVal = JSON.stringify(nextSections?.[key] ?? '');
    if (prevVal !== nextVal) {
      changed.push(key);
    }
  }
  return changed;
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value ?? {}));
}

async function createVersionSnapshot({
  handover,
  updatedBy,
  previousStatus,
  newStatus,
  changeSummary = '',
}) {
  const latestVersion = await HandoverVersion.findOne({ handover: handover._id })
    .sort({ versionNumber: -1 })
    .lean();

  const nextVersionNumber = latestVersion ? latestVersion.versionNumber + 1 : 1;
  const plainSections = handover.sections?.toObject ? handover.sections.toObject() : handover.sections || {};

  const changedSections = latestVersion
    ? computeChangedSections(latestVersion.snapshot?.sections || {}, plainSections)
    : SECTION_KEYS.filter((k) => {
        const val = plainSections[k];
        if (Array.isArray(val)) return val.length > 0;
        return Boolean(val && String(val).trim());
      });

  const versionDoc = await HandoverVersion.create({
    handover: handover._id,
    project: handover.project,
    versionNumber: nextVersionNumber,
    updatedBy,
    previousStatus,
    newStatus,
    changedSections,
    changeSummary: changeSummary.slice(0, 500),
    snapshot: deepClone({
      title: handover.title,
      sections: plainSections,
      readinessScore: handover.readinessScore,
      completenessReport: handover.completenessReport,
      clarificationNote: handover.clarificationNote,
      clarificationResponse: handover.clarificationResponse,
      rejectionReason: handover.rejectionReason,
    }),
  });

  return versionDoc;
}

module.exports = { SECTION_KEYS, computeChangedSections, createVersionSnapshot };
