const express = require('express');
const reservationController = require('../controllers/reservationController');
const { authenticate, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const {
  createReservationSchema,
  validateTicketSchema,
} = require('../validators/reservationValidators');

const router = express.Router();

// Todas las rutas de reservaciones y entradas requieren un usuario autenticado.
router.use(authenticate);

router.post('/', validate(createReservationSchema), reservationController.create);
router.get('/my', reservationController.listMine);
router.get(
  '/manage',
  authorize('Organizer', 'Administrator'),
  reservationController.listManage
);
router.post(
  '/validate-ticket',
  authorize('Organizer', 'Administrator'),
  validate(validateTicketSchema),
  reservationController.validateTicket
);
router.get('/:id', reservationController.getById);
router.patch('/:id/cancel', reservationController.cancel);

module.exports = router;
