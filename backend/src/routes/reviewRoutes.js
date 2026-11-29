const express = require('express');
const reviewController = require('../controllers/reviewController');
const { authenticate, optionalAuthenticate, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const {
  createReviewSchema,
  updateReviewSchema,
  moderateReviewSchema,
} = require('../validators/reviewValidators');

const router = express.Router();

// Define los endpoints para consultar, publicar, editar, eliminar y moderar comentarios.
router.get('/', optionalAuthenticate, reviewController.list);
router.post('/', authenticate, validate(createReviewSchema), reviewController.create);
router.put('/:id', authenticate, validate(updateReviewSchema), reviewController.update);
router.delete('/:id', authenticate, reviewController.remove);
router.patch(
  '/:id/moderate',
  authenticate,
  authorize('Administrator'),
  validate(moderateReviewSchema),
  reviewController.moderate
);

module.exports = router;
