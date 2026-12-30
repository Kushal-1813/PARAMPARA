const mongoose = require('mongoose');

const TASK_STATUSES = ['completed', 'in_progress', 'pending', 'blocked'];
const TASK_PRIORITIES = ['low', 'medium', 'high', 'critical'];

const projectTaskSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    handover: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Handover',
      default: null,
    },
    module: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProjectModule',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      maxlength: [160, 'Task title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: 'pending',
    },
    priority: {
      type: String,
      enum: TASK_PRIORITIES,
      default: 'medium',
    },
    weekNumber: {
      type: Number,
      default: null,
      min: 1,
      max: 52,
    },
    source: {
      type: String,
      enum: ['manual', 'ai'],
      default: 'manual',
    },
    dueDate: {
      type: Date,
      default: null,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'projecttasks',
  }
);

projectTaskSchema.index({ project: 1, status: 1 });
projectTaskSchema.index({ dueDate: 1, status: 1 });

const ProjectTask = mongoose.model('ProjectTask', projectTaskSchema);

module.exports = { ProjectTask, TASK_STATUSES, TASK_PRIORITIES };
