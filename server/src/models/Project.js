const mongoose = require('mongoose');

const PROJECT_DOMAINS = [
  'software',
  'electronics',
  'mechanical',
  'iot_robotics',
  'research',
  'other',
];

const PROJECT_STATUSES = [
  'planning',
  'active',
  'handover_in_progress',
  'completed',
  'on_hold',
  'archived',
];

const PROJECT_PRIORITIES = ['low', 'medium', 'high', 'critical'];

const COMPONENT_CATEGORIES = [
  'electronic',
  'mechanical',
  'sensor',
  'actuator',
  'tool',
  'software',
  'other',
];

const componentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    category: {
      type: String,
      enum: COMPONENT_CATEGORIES,
      default: 'electronic',
    },
    quantity: {
      type: Number,
      default: 1,
      min: 1,
      max: 10000,
    },
    unitCost: {
      type: Number,
      default: 0,
      min: 0,
    },
    currency: {
      type: String,
      trim: true,
      default: 'INR',
      maxlength: 8,
    },
    vendorName: {
      type: String,
      trim: true,
      default: '',
      maxlength: 120,
    },
    purchaseUrl: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 400,
    },
  },
  { _id: false }
);

const literaturePaperSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 220 },
    authors: { type: String, trim: true, default: '', maxlength: 200 },
    year: { type: String, trim: true, default: '', maxlength: 10 },
    venue: { type: String, trim: true, default: '', maxlength: 160 },
    url: { type: String, trim: true, default: '', maxlength: 500 },
    summary: { type: String, trim: true, default: '', maxlength: 600 },
  },
  { _id: false }
);

const holderRegistrationSchema = new mongoose.Schema(
  {
    fullName: { type: String, trim: true, default: '', maxlength: 100 },
    email: { type: String, trim: true, lowercase: true, default: '', maxlength: 140 },
    phone: { type: String, trim: true, default: '', maxlength: 24 },
    institution: { type: String, trim: true, default: '', maxlength: 140 },
    department: { type: String, trim: true, default: '', maxlength: 100 },
    yearOrBatch: { type: String, trim: true, default: '', maxlength: 40 },
    teamMembers: { type: String, trim: true, default: '', maxlength: 240 },
    notes: { type: String, trim: true, default: '', maxlength: 500 },
    registeredAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const projectMemberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    roleInProject: {
      type: String,
      trim: true,
      maxlength: 60,
      default: 'Contributor',
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Project title is required'],
      trim: true,
      minlength: [3, 'Project title must be at least 3 characters'],
      maxlength: [120, 'Project title cannot exceed 120 characters'],
    },
    code: {
      type: String,
      required: [true, 'Project code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      match: [/^[A-Z0-9-]{2,20}$/, 'Project code must be 2–20 uppercase letters, digits, or hyphens'],
    },
    domain: {
      type: String,
      enum: {
        values: PROJECT_DOMAINS,
        message: 'Invalid project domain',
      },
      default: 'software',
    },
    yearLabel: {
      type: String,
      trim: true,
      maxlength: 30,
      default: '',
    },
    description: {
      type: String,
      required: [true, 'Project description is required'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    objectives: {
      type: String,
      trim: true,
      maxlength: [2000, 'Objectives cannot exceed 2000 characters'],
      default: '',
    },
    codeDescription: {
      type: String,
      trim: true,
      maxlength: [10000, 'Code / build description cannot exceed 10000 characters'],
      default: '',
    },
    upgradeIdeas: {
      type: [String],
      default: [],
    },
    components: {
      type: [componentSchema],
      default: [],
    },
    literatureSurvey: {
      type: [literaturePaperSchema],
      default: [],
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: {
        values: PROJECT_STATUSES,
        message: 'Invalid project status',
      },
      default: 'planning',
    },
    priority: {
      type: String,
      enum: {
        values: PROJECT_PRIORITIES,
        message: 'Invalid project priority',
      },
      default: 'medium',
    },
    progress: {
      type: Number,
      min: [0, 'Progress cannot be below 0'],
      max: [100, 'Progress cannot exceed 100'],
      default: 0,
    },
    technologies: {
      type: [String],
      default: [],
    },
    repositoryUrl: {
      type: String,
      trim: true,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    outgoingDeveloper: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    incomingDeveloper: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    adoptionDetails: {
      type: holderRegistrationSchema,
      default: null,
    },
    previousHolderContact: {
      fullName: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
      institution: { type: String, trim: true, default: '' },
      department: { type: String, trim: true, default: '' },
      availability: { type: String, trim: true, default: '' },
    },
    members: {
      type: [projectMemberSchema],
      default: [],
    },
    teamMembers: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 2 && arr.length <= 4,
        message: 'Each project must have between 2 and 4 team members.',
      },
    },
  },
  {
    timestamps: true,
    collection: 'projects',
  }
);

projectSchema.index({ domain: 1, status: 1 });
projectSchema.index({ status: 1, priority: 1 });
projectSchema.index({ outgoingDeveloper: 1 });
projectSchema.index({ incomingDeveloper: 1 });
projectSchema.index({ 'members.user': 1 });
projectSchema.index({ title: 'text', description: 'text', technologies: 'text', codeDescription: 'text' });

const Project = mongoose.model('Project', projectSchema);

module.exports = {
  Project,
  PROJECT_DOMAINS,
  PROJECT_STATUSES,
  PROJECT_PRIORITIES,
  COMPONENT_CATEGORIES,
};
