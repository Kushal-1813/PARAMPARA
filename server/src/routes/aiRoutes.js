const express = require('express');
const rateLimit = require('express-rate-limit');
const {
  getAIStatus,
  listConversations,
  createConversation,
  getMessages,
  askProjectAI,
  deleteConversation,
} = require('../controllers/aiController');
const { requireAuth } = require('../middleware/authMiddleware');
const { validateObjectId } = require('../middleware/validateObjectId');

const aiAskLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many AI queries in a minute. Please wait a moment and try again.',
    code: 'RATE_LIMITED',
  },
});

const router = express.Router();
router.use(requireAuth);

router.get('/status', getAIStatus);
router.get('/conversations', listConversations);
router.post('/conversations', createConversation);
router.get('/conversations/:id/messages', validateObjectId('id'), getMessages);
router.post('/conversations/:id/ask', validateObjectId('id'), aiAskLimiter, askProjectAI);
router.delete('/conversations/:id', validateObjectId('id'), deleteConversation);

module.exports = router;
