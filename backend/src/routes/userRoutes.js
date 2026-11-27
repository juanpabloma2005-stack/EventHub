const express = require('express');
const userController = require('../controllers/userController');
const { authenticate, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { updateUserAdminSchema } = require('../validators/authValidators');

const router = express.Router();

// Protege todas las rutas de gestión de usuarios exclusivamente para el rol Administrator.
router.use(authenticate, authorize('Administrator'));

router.get('/', userController.list);
router.get('/:id', userController.getById);
router.patch('/:id', validate(updateUserAdminSchema), userController.updateByAdmin);

module.exports = router;
