const express = require('express');
const {
  listHandovers,
  createHandover,
  getHandoverById,
  updateHandover,
  submitHandover,
  startReview,
  requestClarification,
  resubmitHandover,
  acceptHandover,
  rejectHandover,
  getHandoverVersions,
  compareHandoverVersions,
  checkCompleteness,
  calculateScore,
  getHandoverRisks,
  updateRiskStatus,
} = require('../controllers/handoverController');
const { requireAuth } = require('../middleware/authMiddleware');
const { validateObjectId } = require('../middleware/validateObjectId');

const router = express.Router();

router.use(requireAuth);

router.get('/', listHandovers);
router.post('/', createHandover);
router.get('/:id', validateObjectId('id'), getHandoverById);
router.put('/:id', validateObjectId('id'), updateHandover);
router.post('/:id/submit', validateObjectId('id'), submitHandover);
router.post('/:id/start-review', validateObjectId('id'), startReview);
router.post('/:id/request-clarification', validateObjectId('id'), requestClarification);
router.post('/:id/resubmit', validateObjectId('id'), resubmitHandover);
router.post('/:id/accept', validateObjectId('id'), acceptHandover);
router.post('/:id/reject', validateObjectId('id'), rejectHandover);
router.post('/:id/check-completeness', validateObjectId('id'), checkCompleteness);
router.post('/:id/calculate-score', validateObjectId('id'), calculateScore);
router.get('/:id/risks', validateObjectId('id'), getHandoverRisks);
router.patch('/:id/risks/:riskId', validateObjectId('id'), validateObjectId('riskId'), updateRiskStatus);
router.get('/:id/versions', validateObjectId('id'), getHandoverVersions);
router.get('/:id/versions/compare', validateObjectId('id'), compareHandoverVersions);

module.exports = router;
