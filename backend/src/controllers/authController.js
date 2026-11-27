const authService = require('../services/authService');

// Registra un usuario nuevo y responde con 201 y sus tokens de sesión.
const register = async (req, res) => {
  const result = await authService.register(req.body);
  res.status(201).json({ data: result });
};

// Verifica el correo electrónico del usuario con el token recibido.
const verifyEmail = async (req, res) => {
  const result = await authService.verifyEmail(req.body);
  res.json({ data: result });
};

// Inicia sesión con email y contraseña y devuelve los tokens.
const login = async (req, res) => {
  const result = await authService.login(req.body);
  res.json({ data: result });
};

// Inicia sesión validando un token de Google OAuth 2.0.
const googleLogin = async (req, res) => {
  const result = await authService.loginWithGoogle(req.body);
  res.json({ data: result });
};

// Renueva el access token a partir de un refresh token válido.
const refresh = async (req, res) => {
  const result = await authService.refreshSession(req.body);
  res.json({ data: result });
};

// Cierra la sesión invalidando el refresh token proporcionado.
const logout = async (req, res) => {
  await authService.logout(req.body);
  res.status(204).end();
};

// Inicia el flujo de recuperación de contraseña enviando el enlace por correo.
const forgotPassword = async (req, res) => {
  const result = await authService.forgotPassword(req.body);
  res.json({ data: result });
};

// Completa el restablecimiento de contraseña validando el token de un solo uso.
const resetPassword = async (req, res) => {
  const result = await authService.resetPassword(req.body);
  res.json({ data: result });
};

// Devuelve el perfil del usuario actualmente autenticado.
const me = async (req, res) => {
  res.json({ data: req.user });
};

module.exports = {
  register,
  verifyEmail,
  login,
  googleLogin,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
  me,
};
