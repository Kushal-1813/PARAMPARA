const express = require('express');
const {
  listModules,
  createModule,
  updateModule,
  deleteModule,
} = require('../controllers/moduleController');
const { requireAuth } = require('../middleware/authMiddleware');
const { validateObjectId } = require('../middleware/validateObjectId');

const router = express.Router();
router.use(requireAuth);

router.get('/', listModules);
router.post('/', createModule);
router.put('/:id', validateObjectId('id'), updateModule);
router.delete('/:id', validateObjectId('id'), deleteModule);

module.exports = router;
