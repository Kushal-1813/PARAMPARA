const express = require('express');
const {
  listDependenciesGraph,
  createDependency,
  updateDependency,
  deleteDependency,
} = require('../controllers/dependencyController');
const { requireAuth } = require('../middleware/authMiddleware');
const { validateObjectId } = require('../middleware/validateObjectId');

const router = express.Router();
router.use(requireAuth);

router.get('/', listDependenciesGraph);
router.post('/', createDependency);
router.put('/:id', validateObjectId('id'), updateDependency);
router.delete('/:id', validateObjectId('id'), deleteDependency);

module.exports = router;
