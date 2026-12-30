const mongoose = require('mongoose');
const { ReadinessAssessment } = require('../models/ReadinessAssessment');
const { AssessmentQuestion, QUESTION_CATEGORIES } = require('../models/AssessmentQuestion');
const { AssessmentAttempt } = require('../models/AssessmentAttempt');
const { Project } = require('../models/Project');
const { Handover } = require('../models/Handover');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const {
  buildAccessibleProjectFilter,
  canUserAccessProject,
  isAssignedOutgoing,
  extractId,
} = require('../middleware/projectAccess');
const {
  isGeminiConfigured,
  generateGeminiContent,
  safeParseJsonFromText,
} = require('../services/geminiService');
const { gradeAssessmentSubmission } = require('../services/assessmentGradingService');
const { logActivity } = require('../services/activityLogService');

const listAssessments = asyncHandler(async (req, res) => {
  const projectId = typeof req.query.projectId === 'string' ? req.query.projectId.trim() : '';

  const accessibleProjects = await Project.find(buildAccessibleProjectFilter(req.user)).select('_id');
  const accessibleIds = accessibleProjects.map((p) => p._id);
  const filter = { project: { $in: accessibleIds } };

  if (projectId) {
    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      throw new AppError('Invalid projectId query parameter.', 400, 'INVALID_ID');
    }
    if (!accessibleIds.some((id) => id.toString() === projectId)) {
      throw new AppError('You are not authorised to view assessments for this project.', 403, 'FORBIDDEN');
    }
    filter.project = projectId;
  }

  const assessments = await ReadinessAssessment.find(filter)
    .populate('project', 'title code')
    .populate('handover', 'title status readinessScore')
    .populate('createdBy', 'name email role')
    .sort({ createdAt: -1 });

  const enriched = await Promise.all(
    assessments.map(async (a) => {
      const [questionCount, myAttempts] = await Promise.all([
        AssessmentQuestion.countDocuments({ assessment: a._id }),
        AssessmentAttempt.find({ assessment: a._id, user: req.user._id })
          .sort({ attemptNumber: -1 })
          .select('attemptNumber scorePercentage passed submittedAt'),
      ]);
      return {
        ...a.toObject(),
        questionCount,
        myAttemptCount: myAttempts.length,
        latestAttempt: myAttempts[0] || null,
      };
    })
  );

  return sendSuccess(res, {
    message: 'Assessments loaded successfully.',
    data: { assessments: enriched },
  });
});

const createManualAssessment = asyncHandler(async (req, res) => {
  const { projectId, handoverId, title, description, passThreshold = 70, questions = [] } = req.body;

  if (!mongoose.Types.ObjectId.isValid(projectId) || !mongoose.Types.ObjectId.isValid(handoverId)) {
    throw new AppError('Valid projectId and handoverId are required.', 400, 'INVALID_ID');
  }

  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');

  const canCreate = req.user.role === 'admin' || isAssignedOutgoing(project, req.user);
  if (!canCreate) {
    throw new AppError('Only an Admin or Outgoing Developer can create assessments.', 403, 'FORBIDDEN');
  }

  const handover = await Handover.findOne({ _id: handoverId, project: project._id });
  if (!handover) throw new AppError('Handover not found for this project.', 404, 'HANDOVER_NOT_FOUND');

  if (!Array.isArray(questions) || questions.length === 0) {
    throw new AppError('Provide at least one multiple-choice question.', 400, 'VALIDATION_ERROR');
  }

  const assessment = await ReadinessAssessment.create({
    project: project._id,
    handover: handover._id,
    title: String(title || `${project.title} Readiness Check`).trim().slice(0, 140),
    description: String(description || '').trim(),
    passThreshold: Math.min(100, Math.max(30, Number(passThreshold) || 70)),
    status: 'published',
    generatedBy: 'manual',
    createdBy: req.user._id,
  });

  const qDocs = questions.map((q, idx) => ({
    assessment: assessment._id,
    project: project._id,
    category: QUESTION_CATEGORIES.includes(q.category) ? q.category : 'architecture',
    questionText: String(q.questionText || '').trim(),
    options: Array.isArray(q.options) ? q.options.slice(0, 4).map((o) => String(o).trim()) : [],
    correctOptionIndex: Number(q.correctOptionIndex),
    explanation: String(q.explanation || 'Grounded in approved handover documentation.').trim(),
    sourceRef: { sourceType: 'handover', section: String(q.section || 'Handover') },
    order: idx + 1,
  }));

  await AssessmentQuestion.insertMany(qDocs);

  await logActivity({
    actor: req.user._id,
    project: project._id,
    entityType: 'assessment',
    entityId: assessment._id,
    action: 'ASSESSMENT_CREATED',
    summary: `${req.user.name} created readiness assessment "${assessment.title}" (${qDocs.length} questions).`,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Readiness assessment created.',
    data: { assessment, questionCount: qDocs.length },
  });
});

const generateAssessmentWithAI = asyncHandler(async (req, res) => {
  const { handoverId, questionCount = 6, passThreshold = 70 } = req.body;
  if (!handoverId || !mongoose.Types.ObjectId.isValid(handoverId)) {
    throw new AppError('A valid handoverId is required.', 400, 'INVALID_ID');
  }

  const handover = await Handover.findById(handoverId).populate('project');
  if (!handover) throw new AppError('Handover not found.', 404, 'HANDOVER_NOT_FOUND');
  if (!canUserAccessProject(handover.project, req.user)) {
    throw new AppError('You are not authorised to access this handover.', 403, 'FORBIDDEN');
  }

  if (!isGeminiConfigured()) {
    throw new AppError(
      'AI question generation requires GEMINI_API_KEY in server/.env. You can still create manual grounded assessments.',
      503,
      'AI_NOT_CONFIGURED'
    );
  }

  const sections = handover.sections?.toObject ? handover.sections.toObject() : handover.sections || {};
  const docContext = JSON.stringify(sections).slice(0, 30000);
  const targetCount = Math.min(10, Math.max(3, Number(questionCount) || 6));

  const systemInstruction = `Generate exactly ${targetCount} multiple-choice readiness questions strictly grounded in the provided project handover JSON.
Categories allowed: architecture, setup, database, api, pending_tasks, deployment, known_issues.
Return ONLY valid JSON:
{
  "title": "Assessment title",
  "questions": [
    {
      "category": "setup",
      "questionText": "...",
      "options": ["opt A", "opt B", "opt C", "opt D"],
      "correctOptionIndex": 0,
      "explanation": "Explains why this option is correct based on the handover.",
      "section": "localSetupInstructions"
    }
  ]
}`;

  const { text } = await generateGeminiContent({
    systemInstruction,
    prompt: `Project: ${handover.project.title}\nHandover Data:\n${docContext}`,
    jsonMode: true,
  });

  const parsed = safeParseJsonFromText(text);
  const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];
  if (rawQuestions.length === 0) {
    throw new AppError('Gemini could not generate valid questions from this handover.', 502, 'AI_EMPTY_RESPONSE');
  }

  const assessment = await ReadinessAssessment.create({
    project: handover.project._id,
    handover: handover._id,
    title: String(parsed.title || `${handover.project.title} Readiness Assessment`).slice(0, 140),
    description: 'Auto-generated from approved handover documentation and verified on the backend.',
    passThreshold: Math.min(100, Math.max(30, Number(passThreshold) || 70)),
    status: 'published',
    generatedBy: 'ai_grounded',
    createdBy: req.user._id,
  });

  const qDocs = rawQuestions
    .filter((q) => Array.isArray(q.options) && q.options.length === 4)
    .map((q, idx) => ({
      assessment: assessment._id,
      project: handover.project._id,
      category: QUESTION_CATEGORIES.includes(q.category) ? q.category : 'architecture',
      questionText: String(q.questionText || '').trim(),
      options: q.options.map((o) => String(o).trim()),
      correctOptionIndex: Math.min(3, Math.max(0, Number(q.correctOptionIndex) || 0)),
      explanation: String(q.explanation || 'Grounded in handover documentation.').trim(),
      sourceRef: { sourceType: 'handover', section: String(q.section || 'Handover') },
      order: idx + 1,
    }));

  await AssessmentQuestion.insertMany(qDocs);

  await logActivity({
    actor: req.user._id,
    project: handover.project._id,
    entityType: 'assessment',
    entityId: assessment._id,
    action: 'ASSESSMENT_GENERATED',
    summary: `${req.user.name} generated AI readiness assessment "${assessment.title}" (${qDocs.length} questions).`,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Grounded readiness assessment generated.',
    data: { assessment, questionCount: qDocs.length },
  });
});

const getAssessmentForTaking = asyncHandler(async (req, res) => {
  const assessment = await ReadinessAssessment.findById(req.params.id)
    .populate('project', 'title code outgoingDeveloper incomingDeveloper members createdBy')
    .populate('handover', 'title readinessScore');
  if (!assessment) throw new AppError('Assessment not found.', 404, 'ASSESSMENT_NOT_FOUND');
  if (!canUserAccessProject(assessment.project, req.user)) {
    throw new AppError('You are not authorised to view this assessment.', 403, 'FORBIDDEN');
  }

  // Strictly omit correctOptionIndex and explanation while taking quiz
  const questions = await AssessmentQuestion.find({ assessment: assessment._id })
    .select('-correctOptionIndex -explanation')
    .sort({ order: 1 });

  return sendSuccess(res, {
    message: 'Assessment loaded.',
    data: { assessment, questions },
  });
});

const submitAttempt = asyncHandler(async (req, res) => {
  const assessment = await ReadinessAssessment.findById(req.params.id).populate(
    'project',
    'title code outgoingDeveloper incomingDeveloper members createdBy'
  );
  if (!assessment) throw new AppError('Assessment not found.', 404, 'ASSESSMENT_NOT_FOUND');
  if (!canUserAccessProject(assessment.project, req.user)) {
    throw new AppError('You are not authorised to submit this assessment.', 403, 'FORBIDDEN');
  }

  const questions = await AssessmentQuestion.find({ assessment: assessment._id })
    .select('+correctOptionIndex')
    .sort({ order: 1 });

  if (questions.length === 0) {
    throw new AppError('This assessment has no questions yet.', 400, 'EMPTY_ASSESSMENT');
  }

  const grading = gradeAssessmentSubmission({
    questions,
    submittedAnswers: req.body.answers || [],
    passThreshold: assessment.passThreshold,
  });

  const previousAttempts = await AssessmentAttempt.countDocuments({
    assessment: assessment._id,
    user: req.user._id,
  });

  const attempt = await AssessmentAttempt.create({
    assessment: assessment._id,
    project: assessment.project._id,
    user: req.user._id,
    attemptNumber: previousAttempts + 1,
    answers: grading.gradedAnswers,
    scorePercentage: grading.scorePercentage,
    correctCount: grading.correctCount,
    totalQuestions: grading.totalQuestions,
    passed: grading.passed,
    categoryBreakdown: grading.categoryBreakdown,
    submittedAt: new Date(),
  });

  await logActivity({
    actor: req.user._id,
    project: assessment.project._id,
    entityType: 'assessment',
    entityId: attempt._id,
    action: 'ASSESSMENT_COMPLETED',
    summary: `${req.user.name} completed "${assessment.title}" — ${grading.scorePercentage}% (${grading.passed ? 'Passed' : 'Failed'}).`,
    metadata: { attemptNumber: attempt.attemptNumber, scorePercentage: grading.scorePercentage },
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: grading.passed
      ? `Congratulations! You passed with ${grading.scorePercentage}%.`
      : `Assessment completed: ${grading.scorePercentage}%. Review explanations and retake when ready.`,
    data: {
      attempt,
      review: grading.reviewItems,
    },
  });
});

const listAttempts = asyncHandler(async (req, res) => {
  const assessment = await ReadinessAssessment.findById(req.params.id).populate(
    'project',
    'title code outgoingDeveloper incomingDeveloper members createdBy'
  );
  if (!assessment) throw new AppError('Assessment not found.', 404, 'ASSESSMENT_NOT_FOUND');
  if (!canUserAccessProject(assessment.project, req.user)) {
    throw new AppError('You are not authorised to view attempts for this assessment.', 403, 'FORBIDDEN');
  }

  const filter = { assessment: assessment._id };
  if (req.user.role === 'incoming_dev') {
    filter.user = req.user._id;
  }

  const attempts = await AssessmentAttempt.find(filter)
    .populate('user', 'name email role')
    .sort({ submittedAt: -1 });

  return sendSuccess(res, {
    message: 'Attempt history loaded.',
    data: { attempts },
  });
});

const getAttemptReview = asyncHandler(async (req, res) => {
  const attempt = await AssessmentAttempt.findById(req.params.attemptId)
    .populate('assessment')
    .populate('user', 'name email role');
  if (!attempt) throw new AppError('Attempt not found.', 404, 'ATTEMPT_NOT_FOUND');

  if (
    req.user.role === 'incoming_dev' &&
    extractId(attempt.user._id || attempt.user) !== extractId(req.user._id)
  ) {
    throw new AppError('You can only review your own assessment attempts.', 403, 'FORBIDDEN');
  }

  const questions = await AssessmentQuestion.find({ assessment: attempt.assessment._id })
    .select('+correctOptionIndex')
    .sort({ order: 1 });

  const ansMap = new Map(attempt.answers.map((a) => [String(a.question), a]));
  const review = questions.map((q) => {
    const entry = ansMap.get(String(q._id));
    return {
      questionId: q._id,
      category: q.category,
      questionText: q.questionText,
      options: q.options,
      selectedOptionIndex: entry ? entry.selectedOptionIndex : null,
      correctOptionIndex: q.correctOptionIndex,
      isCorrect: Boolean(entry?.isCorrect),
      explanation: q.explanation,
      sourceRef: q.sourceRef,
    };
  });

  return sendSuccess(res, {
    message: 'Attempt review loaded.',
    data: { attempt, review },
  });
});

module.exports = {
  listAssessments,
  createManualAssessment,
  generateAssessmentWithAI,
  getAssessmentForTaking,
  submitAttempt,
  listAttempts,
  getAttemptReview,
};
