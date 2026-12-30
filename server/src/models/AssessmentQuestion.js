const mongoose = require('mongoose');

const QUESTION_CATEGORIES = [
  'architecture',
  'setup',
  'database',
  'api',
  'pending_tasks',
  'deployment',
  'known_issues',
];

const assessmentQuestionSchema = new mongoose.Schema(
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
    category: {
      type: String,
      enum: QUESTION_CATEGORIES,
      default: 'architecture',
    },
    questionText: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    options: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 4,
        message: 'Each question must have exactly 4 answer options.',
      },
    },
    correctOptionIndex: {
      type: Number,
      required: true,
      min: 0,
      max: 3,
      select: false, // Hidden by default so quiz takers cannot inspect answers
    },
    explanation: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    sourceRef: {
      sourceType: { type: String, default: 'handover' },
      section: { type: String, default: '' },
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    collection: 'assessmentquestions',
  }
);

assessmentQuestionSchema.index({ assessment: 1, order: 1 });

const AssessmentQuestion = mongoose.model('AssessmentQuestion', assessmentQuestionSchema);

module.exports = { AssessmentQuestion, QUESTION_CATEGORIES };
