const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { authenticate, authorize } = require('../middlewares/auth');

const router = express.Router();

// Protege los endpoints de estadísticas según el rol del usuario autenticado.
router.get(
  '/organizer',
  authenticate,
  authorize('Organizer', 'Administrator'),
  dashboardController.organizerDashboard
);

router.get(
  '/admin',
  authenticate,
  authorize('Administrator'),
  dashboardController.adminDashboard
);

module.exports = router;
