const express = require('express');
const {
  listTasks,
  createTask,
  updateTask,
  deleteTask,
  suggestWeeklyTasks,
} = require('../controllers/taskController');
const { requireAuth } = require('../middleware/authMiddleware');
const { validateObjectId } = require('../middleware/validateObjectId');

const router = express.Router();

router.use(requireAuth);

router.get('/', listTasks);
router.post('/suggest', suggestWeeklyTasks);
router.post('/', createTask);
router.put('/:id', validateObjectId('id'), updateTask);
router.delete('/:id', validateObjectId('id'), deleteTask);

module.exports = router;
