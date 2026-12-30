const mongoose = require('mongoose');

const readinessAssessmentSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    handover: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Handover',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Assessment title is required'],
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    passThreshold: {
      type: Number,
      default: 70,
      min: 30,
      max: 100,
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'published',
    },
    generatedBy: {
      type: String,
      enum: ['ai_grounded', 'manual', 'hybrid'],
      default: 'ai_grounded',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'readinessassessments',
  }
);

readinessAssessmentSchema.index({ project: 1, status: 1 });
readinessAssessmentSchema.index({ handover: 1 });

const ReadinessAssessment = mongoose.model('ReadinessAssessment', readinessAssessmentSchema);

module.exports = { ReadinessAssessment };
