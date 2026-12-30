const mongoose = require('mongoose');

const MODULE_CATEGORIES = [
  'frontend',
  'backend',
  'auth',
  'database',
  'ai',
  'notification',
  'integration',
  'infra',
  'other',
];

const MODULE_STATUSES = ['planned', 'in_progress', 'completed', 'incomplete', 'deprecated'];

const projectModuleSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    name: {
      type: String,
      required: [true, 'Module name is required'],
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    category: {
      type: String,
      enum: MODULE_CATEGORIES,
      default: 'backend',
    },
    technologies: {
      type: [String],
      default: [],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      enum: MODULE_STATUSES,
      default: 'in_progress',
    },
    isCritical: {
      type: Boolean,
      default: false,
    },
    position: {
      x: { type: Number, default: 80 },
      y: { type: Number, default: 80 },
    },
  },
  {
    timestamps: true,
    collection: 'projectmodules',
  }
);

projectModuleSchema.index({ project: 1, name: 1 }, { unique: true });
projectModuleSchema.index({ project: 1, status: 1 });

const ProjectModule = mongoose.model('ProjectModule', projectModuleSchema);

module.exports = { ProjectModule, MODULE_CATEGORIES, MODULE_STATUSES };
