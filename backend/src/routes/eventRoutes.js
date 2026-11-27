const express = require('express');
const eventController = require('../controllers/eventController');
const { authenticate, optionalAuthenticate, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { createEventSchema, updateEventSchema } = require('../validators/eventValidators');

const router = express.Router();

// Define los endpoints públicos de consulta y los endpoints protegidos para organizadores y administradores.
router.get('/', optionalAuthenticate, eventController.list);
router.get('/:id', optionalAuthenticate, eventController.getById);
router.post(
  '/',
  authenticate,
  authorize('Organizer', 'Administrator'),
  validate(createEventSchema),
  eventController.create
);
router.put(
  '/:id',
  authenticate,
  authorize('Organizer', 'Administrator'),
  validate(updateEventSchema),
  eventController.update
);
router.patch(
  '/:id/publish',
  authenticate,
  authorize('Organizer', 'Administrator'),
  eventController.publish
);
router.patch(
  '/:id/cancel',
  authenticate,
  authorize('Organizer', 'Administrator'),
  eventController.cancel
);

module.exports = router;
