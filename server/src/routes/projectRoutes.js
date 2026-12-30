const express = require('express');
const {
  listProjects,
  createProject,
  getProjectById,
  updateProject,
  assignDevelopers,
  optIntoProject,
  addProjectMember,
  removeProjectMember,
  deleteProject,
} = require('../controllers/projectController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
const { validateObjectId } = require('../middleware/validateObjectId');

const router = express.Router();

router.use(requireAuth);

router.get('/', listProjects);
router.post('/', requireRole('admin', 'outgoing_dev'), createProject);
router.get('/:id', validateObjectId('id'), getProjectById);
router.put('/:id', validateObjectId('id'), updateProject);
router.delete('/:id', requireRole('admin'), validateObjectId('id'), deleteProject);
router.patch('/:id/assign', requireRole('admin'), validateObjectId('id'), assignDevelopers);
router.post('/:id/adopt', validateObjectId('id'), optIntoProject);
router.post('/:id/members', requireRole('admin'), validateObjectId('id'), addProjectMember);
router.delete(
  '/:id/members/:userId',
  requireRole('admin'),
  validateObjectId('id'),
  validateObjectId('userId'),
  removeProjectMember
);

module.exports = router;
