const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticate, authorize } = require('../middlewares/auth');
const createError = require('../utils/createError');

const router = express.Router();

// Permite que el endpoint diario sea invocado por Amazon EventBridge/Lambda (mediante X-Cron-Secret) o por un Administrador.
const authorizeCronOrAdmin = (req, res, next) => {
  const cronSecret = process.env.CRON_SECRET;
  const headerSecret = req.headers['x-cron-secret'];

  if (cronSecret && headerSecret && headerSecret === cronSecret) {
    return next();
  }

  return authenticate(req, res, () => {
    authorize('Administrator')(req, res, next);
  });
};

// Permite a organizadores y administradores generar reportes serverless de sus eventos.
router.post(
  '/events/:eventId',
  authenticate,
  authorize('Organizer', 'Administrator'),
  reportController.generateForEvent
);

// Ejecuta la tarea programada diaria de reportes en S3 y notificaciones por correo SES (RC-04).
router.post(
  '/daily-summary',
  authorizeCronOrAdmin,
  reportController.triggerDailyCron
);

module.exports = router;
