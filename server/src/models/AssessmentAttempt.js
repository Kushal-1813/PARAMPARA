const mongoose = require('mongoose');

const assessmentAttemptSchema = new mongoose.Schema(
  {
    assessment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ReadinessAssessment',
      required: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    attemptNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    answers: [
      {
        question: { type: mongoose.Schema.Types.ObjectId, ref: 'AssessmentQuestion', required: true },
        selectedOptionIndex: { type: Number, required: true, min: 0, max: 3 },
        isCorrect: { type: Boolean, required: true },
      },
    ],
    scorePercentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    correctCount: { type: Number, required: true },
    totalQuestions: { type: Number, required: true },
    passed: { type: Boolean, required: true },
    categoryBreakdown: [
      {
        category: String,
        correct: Number,
        total: Number,
        percentage: Number,
      },
    ],
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: 'assessmentattempts',
  }
);

assessmentAttemptSchema.index({ assessment: 1, user: 1, attemptNumber: 1 });
assessmentAttemptSchema.index({ project: 1, user: 1 });

const AssessmentAttempt = mongoose.model('AssessmentAttempt', assessmentAttemptSchema);

module.exports = { AssessmentAttempt };
