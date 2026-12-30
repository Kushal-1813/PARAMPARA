const express = require('express');
const {
  listUsers,
  listDevelopers,
  getUserById,
  updateMyProfile,
  updateUserRoleOrStatus,
  toggleBookmark,
} = require('../controllers/userController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
const { validateObjectId } = require('../middleware/validateObjectId');

const router = express.Router();

router.use(requireAuth);

router.get('/', requireRole('admin'), listUsers);
router.get('/developers', requireRole('admin'), listDevelopers);
router.patch('/me', updateMyProfile);
router.post('/me/bookmarks/:projectId', validateObjectId('projectId'), toggleBookmark);
router.get('/:id', validateObjectId('id'), getUserById);
router.patch('/:id/role', requireRole('admin'), validateObjectId('id'), updateUserRoleOrStatus);

module.exports = router;
