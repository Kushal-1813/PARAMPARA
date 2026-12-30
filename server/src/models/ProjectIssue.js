const mongoose = require('mongoose');

const ISSUE_SEVERITIES = ['low', 'medium', 'high', 'critical'];
const ISSUE_STATUSES = ['open', 'in_progress', 'resolved', 'wont_fix'];

const projectIssueSchema = new mongoose.Schema(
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
      required: [true, 'Issue title is required'],
      trim: true,
      maxlength: [160, 'Issue title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      required: [true, 'Issue description is required'],
      trim: true,
      maxlength: [2500, 'Description cannot exceed 2500 characters'],
    },
    severity: {
      type: String,
      enum: ISSUE_SEVERITIES,
      default: 'medium',
    },
    status: {
      type: String,
      enum: ISSUE_STATUSES,
      default: 'open',
    },
    stepsToReproduce: {
      type: String,
      trim: true,
      default: '',
      maxlength: [2000, 'Steps to reproduce cannot exceed 2000 characters'],
    },
    troubleshootingNotes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [2500, 'Troubleshooting notes cannot exceed 2500 characters'],
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'projectissues',
  }
);

projectIssueSchema.index({ project: 1, status: 1, severity: 1 });

const ProjectIssue = mongoose.model('ProjectIssue', projectIssueSchema);

module.exports = { ProjectIssue, ISSUE_SEVERITIES, ISSUE_STATUSES };
