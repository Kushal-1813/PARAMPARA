const mongoose = require('mongoose');

const HANDOVER_STATUSES = [
  'draft',
  'submitted',
  'under_review',
  'clarification_requested',
  'resubmitted',
  'accepted',
  'rejected',
];

const resourceLinkSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, required: true, maxlength: 120 },
    url: { type: String, trim: true, required: true, maxlength: 500 },
    type: { type: String, trim: true, default: 'documentation', maxlength: 40 },
  },
  { _id: false }
);

const technicalDecisionSchema = new mongoose.Schema(
  {
    decision: { type: String, trim: true, required: true, maxlength: 240 },
    rationale: { type: String, trim: true, default: '', maxlength: 1000 },
    impact: { type: String, trim: true, default: '', maxlength: 500 },
  },
  { _id: false }
);

const sectionsSchema = new mongoose.Schema(
  {
    projectOverview: { type: String, default: '', maxlength: 6000 },
    projectObjectives: { type: String, default: '', maxlength: 4000 },
    currentDevelopmentStatus: { type: String, default: '', maxlength: 4000 },
    completedTasksSummary: { type: String, default: '', maxlength: 6000 },
    pendingTasksSummary: { type: String, default: '', maxlength: 6000 },
    unresolvedBugsSummary: { type: String, default: '', maxlength: 6000 },
    technicalArchitecture: { type: String, default: '', maxlength: 8000 },
    technologiesAndFrameworks: { type: [String], default: [] },
    databaseInformation: { type: String, default: '', maxlength: 6000 },
    apiDocumentation: { type: String, default: '', maxlength: 8000 },
    localSetupInstructions: { type: String, default: '', maxlength: 6000 },
    environmentConfiguration: { type: String, default: '', maxlength: 6000 },
    deploymentInstructions: { type: String, default: '', maxlength: 6000 },
    knownLimitations: { type: String, default: '', maxlength: 4000 },
    importantResources: { type: [resourceLinkSchema], default: [] },
    technicalDecisions: { type: [technicalDecisionSchema], default: [] },
    recommendations: { type: String, default: '', maxlength: 4000 },
    testingInstructions: { type: String, default: '', maxlength: 5000 },
  },
  { _id: false }
);

const knowledgeGapSchema = new mongoose.Schema(
  {
    ruleKey: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    severity: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
    source: { type: String, enum: ['deterministic', 'ai_suggested'], default: 'deterministic' },
    affectedModule: { type: mongoose.Schema.Types.ObjectId, ref: 'ProjectModule', default: null },
    suggestedAction: { type: String, default: '', trim: true },
    status: { type: String, enum: ['open', 'resolved'], default: 'open' },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    resolvedAt: { type: Date, default: null },
    resolutionNote: { type: String, default: '', trim: true },
  },
  { timestamps: false }
);

const handoverSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Handover title is required'],
      trim: true,
      minlength: [3, 'Handover title must be at least 3 characters'],
      maxlength: [140, 'Handover title cannot exceed 140 characters'],
    },
    versionNumber: {
      type: Number,
      default: 1,
      min: 1,
    },
    status: {
      type: String,
      enum: {
        values: HANDOVER_STATUSES,
        message: 'Invalid handover status',
      },
      default: 'draft',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    sections: {
      type: sectionsSchema,
      default: () => ({}),
    },
    completenessReport: {
      percentage: { type: Number, default: 0 },
      completedSections: { type: [String], default: [] },
      missingSections: { type: [String], default: [] },
      incompleteSections: { type: [String], default: [] },
      suggestions: { type: [String], default: [] },
      checkedAt: { type: Date, default: null },
    },
    readinessScore: {
      overall: { type: Number, default: 0 },
      categories: { type: [mongoose.Schema.Types.Mixed], default: [] },
      explanation: { type: String, default: '' },
      calculatedAt: { type: Date, default: null },
    },
    knowledgeGaps: {
      type: [knowledgeGapSchema],
      default: [],
    },
    secretWarnings: {
      type: [
        {
          field: String,
          patternType: String,
          lineHint: String,
          detectedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    clarificationNote: { type: String, default: '', maxlength: 2000 },
    clarificationResponse: { type: String, default: '', maxlength: 2000 },
    rejectionReason: { type: String, default: '', maxlength: 2000 },
    submittedAt: { type: Date, default: null },
    acceptedAt: { type: Date, default: null },
    rejectedAt: { type: Date, default: null },
    isLocked: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    collection: 'handovers',
  }
);

handoverSchema.index({ project: 1, status: 1 });
handoverSchema.index({ assignedTo: 1, status: 1 });
handoverSchema.index({ createdBy: 1 });

const Handover = mongoose.model('Handover', handoverSchema);

module.exports = { Handover, HANDOVER_STATUSES };
