const { z } = require('zod');

// Esquema para validar el registro de un nuevo usuario.
const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must have at least 2 characters'),
  email: z.string().trim().email('Invalid email address'),
  password: z.string().min(8, 'Password must have at least 8 characters'),
  role: z.enum(['Organizer', 'Attendee']).optional().default('Attendee'),
});

// Esquema para validar el inicio de sesión con email y contraseña.
const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

// Esquema para validar el inicio de sesión mediante Google OAuth 2.0.
const googleAuthSchema = z.object({
  idToken: z.string().min(1, 'Google idToken is required'),
  role: z.enum(['Organizer', 'Attendee']).optional().default('Attendee'),
});

// Esquema para validar la renovación o cierre de sesión con refresh token.
const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

// Esquema para validar el token de verificación de correo electrónico.
const verifyEmailSchema = z.object({
  token: z.string().min(1, 'Verification token is required'),
});

// Esquema para validar la solicitud de recuperación de contraseña.
const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
});

// Esquema para validar el restablecimiento de contraseña con token.
const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: z.string().min(8, 'New password must have at least 8 characters'),
});

// Esquema para que el administrador actualice el rol o estado de un usuario.
const updateUserAdminSchema = z.object({
  role: z.enum(['Administrator', 'Organizer', 'Attendee']).optional(),
  isActive: z.boolean().optional(),
});

module.exports = {
  registerSchema,
  loginSchema,
  googleAuthSchema,
  refreshTokenSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateUserAdminSchema,
};
