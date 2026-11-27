const express = require('express');
const categoryController = require('../controllers/categoryController');
const { authenticate, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { createCategorySchema, updateCategorySchema } = require('../validators/categoryValidators');

const router = express.Router();

// Permite a cualquier usuario consultar las categorías y restringe la edición al rol Administrator.
router.get('/', categoryController.list);
router.get('/:id', categoryController.getById);
router.post('/', authenticate, authorize('Administrator'), validate(createCategorySchema), categoryController.create);
router.put('/:id', authenticate, authorize('Administrator'), validate(updateCategorySchema), categoryController.update);
router.delete('/:id', authenticate, authorize('Administrator'), categoryController.remove);

module.exports = router;
