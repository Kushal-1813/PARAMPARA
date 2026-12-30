const mongoose = require('mongoose');
const { AIConversation } = require('../models/AIConversation');
const { AIMessage } = require('../models/AIMessage');
const { Project } = require('../models/Project');
const { Handover } = require('../models/Handover');
const { ProjectModule } = require('../models/ProjectModule');
const { ProjectIssue } = require('../models/ProjectIssue');
const { ProjectTask } = require('../models/ProjectTask');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { canUserAccessProject, extractId } = require('../middleware/projectAccess');
const {
  isGeminiConfigured,
  generateGeminiContent,
  safeParseJsonFromText,
} = require('../services/geminiService');
const {
  buildChunksFromProjectData,
  rankChunksForQuestion,
} = require('../services/ragRetrievalService');
const { env } = require('../config/env');

const getAIStatus = asyncHandler(async (_req, res) => {
  return sendSuccess(res, {
    message: 'AI status loaded.',
    data: {
      configured: isGeminiConfigured(),
      model: env.geminiModel,
    },
  });
});

const listConversations = asyncHandler(async (req, res) => {
  const { projectId } = req.query;
  if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
    throw new AppError('A valid projectId query parameter is required.', 400, 'INVALID_ID');
  }

  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');

  const conversations = await AIConversation.find({
    project: project._id,
    user: req.user._id,
    isArchived: false,
  }).sort({ lastMessageAt: -1 });

  return sendSuccess(res, {
    message: 'AI conversations loaded.',
    data: { conversations },
  });
});

const createConversation = asyncHandler(async (req, res) => {
  const { projectId, title } = req.body;
  if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
    throw new AppError('A valid projectId is required.', 400, 'INVALID_ID');
  }

  const project = await Project.findById(projectId);
  if (!project) throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');

  const conversation = await AIConversation.create({
    project: project._id,
    user: req.user._id,
    title: typeof title === 'string' && title.trim() ? title.trim().slice(0, 140) : 'New Project Chat',
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'AI conversation created.',
    data: { conversation },
  });
});

const getMessages = asyncHandler(async (req, res) => {
  const conversation = await AIConversation.findById(req.params.id);
  if (!conversation) throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');

  if (req.user.role !== 'admin' && extractId(conversation.user) !== extractId(req.user._id)) {
    throw new AppError('You are not authorised to view this conversation.', 403, 'FORBIDDEN');
  }

  const messages = await AIMessage.find({
    conversation: conversation._id,
    project: conversation.project,
  }).sort({ createdAt: 1 });

  return sendSuccess(res, {
    message: 'Conversation messages loaded.',
    data: { conversation, messages },
  });
});

const askProjectAI = asyncHandler(async (req, res) => {
  const question = typeof req.body.question === 'string' ? req.body.question.trim() : '';
  if (question.length < 3) {
    throw new AppError('Please ask a clear question (at least 3 characters).', 400, 'VALIDATION_ERROR');
  }

  const conversation = await AIConversation.findById(req.params.id);
  if (!conversation) throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');

  if (extractId(conversation.user) !== extractId(req.user._id) && req.user.role !== 'admin') {
    throw new AppError('You are not authorised to post in this conversation.', 403, 'FORBIDDEN');
  }

  const project = await Project.findById(conversation.project).lean();
  if (!project) {
    throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  }

  // Strictly fail cleanly if Gemini is unavailable (never fabricate AI answers)
  if (!isGeminiConfigured()) {
    throw new AppError(
      'Gemini AI is not configured yet. Add GEMINI_API_KEY in server/.env and restart the backend to enable project chat.',
      503,
      'AI_NOT_CONFIGURED'
    );
  }

  // Strictly project-isolated approved knowledge retrieval
  const [handovers, modules, issues, tasks] = await Promise.all([
    Handover.find({
      project: project._id,
      status: { $in: ['submitted', 'under_review', 'clarification_requested', 'resubmitted', 'accepted'] },
    }).lean(),
    ProjectModule.find({ project: project._id }).populate('owner', 'name').lean(),
    ProjectIssue.find({ project: project._id }).lean(),
    ProjectTask.find({ project: project._id }).lean(),
  ]);

  const allChunks = buildChunksFromProjectData({
    project,
    handovers,
    documents: [],
    modules,
    issues,
    tasks,
  });
  if (allChunks.length === 0) {
    const userMsg = await AIMessage.create({
      conversation: conversation._id,
      project: project._id,
      role: 'user',
      content: question,
    });
    const assistantMsg = await AIMessage.create({
      conversation: conversation._id,
      project: project._id,
      role: 'assistant',
      content:
        'This information is not documented yet because this project has no submitted/approved handovers, approved documents, modules, tasks, or issues.',
      sources: [],
      notDocumented: true,
    });
    conversation.lastMessageAt = new Date();
    if (conversation.title === 'New Project Chat') {
      conversation.title = question.slice(0, 60);
    }
    await conversation.save();

    return sendSuccess(res, {
      message: 'No approved documentation available for this project yet.',
      data: { userMessage: userMsg, assistantMessage: assistantMsg, conversation },
    });
  }

  const relevantChunks = rankChunksForQuestion(question, allChunks, 6);
  const contextText = relevantChunks
    .map(
      (c, idx) =>
        `[SOURCE ${idx + 1}] (${c.sourceType} | ${c.title} — ${c.section})\n${c.text}`
    )
    .join('\n\n---\n\n');

  const systemInstruction = `You are PARAMPARA Project AI assisting a developer on project "${project.title}" (${project.code}).
Answer STRICTLY using the numbered SOURCE blocks provided below.
Rules:
1. Do NOT invent technical instructions, API routes, credentials, or architecture details not present in the sources.
2. If the answer is NOT in the supplied sources, set "notDocumented": true and clearly explain what is missing.
3. Return ONLY valid JSON with shape:
{
  "answer": "Clear, structured English response referencing [SOURCE N] where appropriate.",
  "notDocumented": boolean,
  "citedSourceNumbers": [1, 2]
}`;

  const prompt = `Question from developer: ${question}\n\nApproved Project Context:\n${contextText}`;

  const { text, model } = await generateGeminiContent({
    systemInstruction,
    prompt,
    jsonMode: true,
  });

  const parsed = safeParseJsonFromText(text);
  const citedIndices = Array.isArray(parsed.citedSourceNumbers)
    ? parsed.citedSourceNumbers
        .map((n) => Number(n) - 1)
        .filter((i) => Number.isInteger(i) && i >= 0 && i < relevantChunks.length)
    : [];

  const chosenChunks =
    citedIndices.length > 0
      ? [...new Set(citedIndices)].map((i) => relevantChunks[i])
      : relevantChunks.slice(0, 3);

  const sources = parsed.notDocumented
    ? []
    : chosenChunks.map((c) => ({
        sourceType: c.sourceType,
        sourceId: c.sourceId,
        title: c.title,
        section: c.section,
        snippet: c.text.slice(0, 260),
      }));

  const userMsg = await AIMessage.create({
    conversation: conversation._id,
    project: project._id,
    role: 'user',
    content: question,
  });

  const assistantMsg = await AIMessage.create({
    conversation: conversation._id,
    project: project._id,
    role: 'assistant',
    content: String(parsed.answer || 'Unable to find this information in the approved documentation.'),
    sources,
    notDocumented: Boolean(parsed.notDocumented),
    aiMeta: { model },
  });

  conversation.lastMessageAt = new Date();
  if (conversation.title === 'New Project Chat') {
    conversation.title = question.slice(0, 60);
  }
  await conversation.save();

  return sendSuccess(res, {
    message: 'Grounded answer generated.',
    data: {
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      conversation,
    },
  });
});

const deleteConversation = asyncHandler(async (req, res) => {
  const conversation = await AIConversation.findById(req.params.id);
  if (!conversation) throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');

  if (req.user.role !== 'admin' && extractId(conversation.user) !== extractId(req.user._id)) {
    throw new AppError('You are not authorised to delete this conversation.', 403, 'FORBIDDEN');
  }

  conversation.isArchived = true;
  await conversation.save();

  return sendSuccess(res, {
    message: 'Conversation removed.',
    data: null,
  });
});

module.exports = {
  getAIStatus,
  listConversations,
  createConversation,
  getMessages,
  askProjectAI,
  deleteConversation,
};
