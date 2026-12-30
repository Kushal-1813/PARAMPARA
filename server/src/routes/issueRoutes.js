const express = require('express');
const {
  listIssues,
  createIssue,
  updateIssue,
  deleteIssue,
} = require('../controllers/issueController');
const { requireAuth } = require('../middleware/authMiddleware');
const { validateObjectId } = require('../middleware/validateObjectId');

const router = express.Router();

router.use(requireAuth);

router.get('/', listIssues);
router.post('/', createIssue);
router.put('/:id', validateObjectId('id'), updateIssue);
router.delete('/:id', validateObjectId('id'), deleteIssue);

module.exports = router;
