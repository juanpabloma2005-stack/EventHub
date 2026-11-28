const express = require('express');
const storageController = require('../controllers/storageController');
const { authenticate, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { presignUploadSchema } = require('../validators/eventValidators');

const router = express.Router();

// Protege la generación de URLs de almacenamiento en S3 para usuarios autenticados con permisos.
router.post(
  '/upload-url',
  authenticate,
  authorize('Organizer', 'Administrator'),
  validate(presignUploadSchema),
  storageController.getUploadUrl
);
router.get(
  '/download-url',
  authenticate,
  authorize('Organizer', 'Administrator'),
  storageController.getDownloadUrl
);

module.exports = router;
