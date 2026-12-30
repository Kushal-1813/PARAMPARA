const express = require('express');
const {
  listAssessments,
  createManualAssessment,
  generateAssessmentWithAI,
  getAssessmentForTaking,
  submitAttempt,
  listAttempts,
  getAttemptReview,
} = require('../controllers/assessmentController');
const { requireAuth } = require('../middleware/authMiddleware');
const { validateObjectId } = require('../middleware/validateObjectId');

const router = express.Router();
router.use(requireAuth);

router.get('/', listAssessments);
router.post('/', createManualAssessment);
router.post('/generate', generateAssessmentWithAI);
router.get('/attempts/:attemptId', validateObjectId('attemptId'), getAttemptReview);
router.get('/:id', validateObjectId('id'), getAssessmentForTaking);
router.post('/:id/attempts', validateObjectId('id'), submitAttempt);
router.get('/:id/attempts', validateObjectId('id'), listAttempts);

module.exports = router;
