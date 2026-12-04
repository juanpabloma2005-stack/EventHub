const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const userRepository = require('../repositories/userRepository');
const emailService = require('./emailService');
const createError = require('../utils/createError');

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Genera un hash SHA-256 para almacenar tokens de un solo uso o refresh tokens de forma segura.
const hashToken = (token) => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

// Obtiene los secretos JWT exigiendo configuración explícita en entorno de producción.
const getJwtSecrets = () => {
  if (process.env.NODE_ENV === 'production' && (!process.env.JWT_ACCESS_SECRET || !process.env.JWT_REFRESH_SECRET)) {
    throw createError(500, 'JWT secrets must be configured in production');
  }
  return {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'dev_access_secret',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret',
  };
};

// Genera el par de access token y refresh token para una sesión de usuario.
const generateTokens = (user) => {
  const { accessSecret, refreshSecret } = getJwtSecrets();
  const accessExpiresIn = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
  const refreshExpiresIn = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

  const accessToken = jwt.sign(
    { sub: user._id.toString(), role: user.role, email: user.email },
    accessSecret,
    { expiresIn: accessExpiresIn }
  );

  const refreshToken = jwt.sign(
    { sub: user._id.toString(), jti: crypto.randomUUID() },
    refreshSecret,
    { expiresIn: refreshExpiresIn }
  );

  return { accessToken, refreshToken };
};

// Registra un nuevo usuario, hashea su contraseña y envía correo de verificación.
const register = async ({ name, email, password, role = 'Attendee' }) => {
  const existing = await userRepository.findByEmail(email);
  if (existing) {
    throw createError(409, 'Email is already registered');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const rawVerificationToken = crypto.randomBytes(32).toString('hex');
  const emailVerificationTokenHash = hashToken(rawVerificationToken);
  const emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

  const allowedRole = role === 'Organizer' ? 'Organizer' : 'Attendee';

  const user = await userRepository.createUser({
    name,
    email,
    passwordHash,
    role: allowedRole,
    isEmailVerified: false,
    emailVerificationTokenHash,
    emailVerificationExpires,
  });

  try {
    await emailService.sendVerificationEmail(user, rawVerificationToken);
  } catch (err) {
    console.error(`Failed to send verification email to ${user.email}:`, err.message);
  }

  const tokens = generateTokens(user);
  const refreshHash = hashToken(tokens.refreshToken);

  await userRepository.updateUser(user._id, {
    $push: { refreshTokenHashes: refreshHash },
  });

  return {
    user,
    ...tokens,
    verificationToken: process.env.NODE_ENV !== 'production' ? rawVerificationToken : undefined,
  };
};

// Verifica el correo electrónico del usuario mediante el token enviado por email.
const verifyEmail = async ({ token }) => {
  const tokenHash = hashToken(token);
  const user = await userRepository.findByVerificationToken(tokenHash);

  if (!user) {
    throw createError(400, 'Invalid or expired verification token');
  }

  const updatedUser = await userRepository.updateUser(user._id, {
    isEmailVerified: true,
    emailVerificationTokenHash: null,
    emailVerificationExpires: null,
  });

  return { user: updatedUser };
};

// Autentica un usuario con email y contraseña y registra su sesión con refresh token.
const login = async ({ email, password }) => {
  const user = await userRepository.findByEmail(email);

  if (!user || !user.passwordHash) {
    throw createError(401, 'Invalid email or password');
  }

  if (!user.isActive) {
    throw createError(403, 'User account is disabled');
  }

  const isValidPassword = await bcrypt.compare(password, user.passwordHash);
  if (!isValidPassword) {
    throw createError(401, 'Invalid email or password');
  }

  const tokens = generateTokens(user);
  const refreshHash = hashToken(tokens.refreshToken);

  await userRepository.updateUser(user._id, {
    $push: { refreshTokenHashes: { $each: [refreshHash], $slice: -5 } },
  });

  return {
    user,
    ...tokens,
  };
};

// Verifica un idToken de Google OAuth 2.0 y crea o inicia sesión del usuario.
const loginWithGoogle = async ({ idToken, role = 'Attendee' }) => {
  let payload;

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch (err) {
    throw createError(401, 'Invalid Google token');
  }

  if (!payload || !payload.email) {
    throw createError(401, 'Google token did not provide an email');
  }

  let user = await userRepository.findByEmail(payload.email);

  if (!user) {
    const allowedRole = role === 'Organizer' ? 'Organizer' : 'Attendee';
    user = await userRepository.createUser({
      name: payload.name || payload.email.split('@')[0],
      email: payload.email,
      googleId: payload.sub,
      role: allowedRole,
      isEmailVerified: true,
    });
  } else if (!user.googleId) {
    user = await userRepository.updateUser(user._id, {
      googleId: payload.sub,
      isEmailVerified: true,
    });
  }

  if (!user.isActive) {
    throw createError(403, 'User account is disabled');
  }

  const tokens = generateTokens(user);
  const refreshHash = hashToken(tokens.refreshToken);

  await userRepository.updateUser(user._id, {
    $push: { refreshTokenHashes: { $each: [refreshHash], $slice: -5 } },
  });

  return {
    user,
    ...tokens,
  };
};

// Renueva el access token y rota el refresh token validando que la sesión siga activa.
const refreshSession = async ({ refreshToken }) => {
  const { refreshSecret } = getJwtSecrets();

  let payload;
  try {
    payload = jwt.verify(refreshToken, refreshSecret);
  } catch (err) {
    throw createError(401, 'Invalid or expired refresh token');
  }

  const user = await userRepository.findById(payload.sub);
  if (!user || !user.isActive) {
    throw createError(401, 'User account not found or inactive');
  }

  const currentHash = hashToken(refreshToken);
  if (!user.refreshTokenHashes.includes(currentHash)) {
    throw createError(401, 'Refresh token has been revoked');
  }

  const tokens = generateTokens(user);
  const newHash = hashToken(tokens.refreshToken);

  const remainingHashes = user.refreshTokenHashes.filter((h) => h !== currentHash);
  remainingHashes.push(newHash);

  await userRepository.updateUser(user._id, {
    refreshTokenHashes: remainingHashes.slice(-5),
  });

  return {
    user,
    ...tokens,
  };
};

// Invalida el refresh token actual para cerrar la sesión del usuario.
const logout = async ({ refreshToken }) => {
  if (!refreshToken) return;

  const currentHash = hashToken(refreshToken);
  const { refreshSecret } = getJwtSecrets();

  try {
    const payload = jwt.verify(refreshToken, refreshSecret);
    if (payload && payload.sub) {
      await userRepository.updateUser(payload.sub, {
        $pull: { refreshTokenHashes: currentHash },
      });
    }
  } catch (err) {
    // Si el token ya expiró o es inválido, se ignora silenciosamente al cerrar sesión.
  }
};

// Genera un token de recuperación de contraseña con expiración y lo envía por correo.
const forgotPassword = async ({ email }) => {
  const user = await userRepository.findByEmail(email);

  if (!user) {
    return { message: 'If the email is registered, a recovery link has been sent' };
  }

  const rawResetToken = crypto.randomBytes(32).toString('hex');
  const passwordResetTokenHash = hashToken(rawResetToken);
  const passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);

  await userRepository.updateUser(user._id, {
    passwordResetTokenHash,
    passwordResetExpires,
  });

  try {
    await emailService.sendPasswordResetEmail(user, rawResetToken);
  } catch (err) {
    console.error(`Failed to send password reset email to ${user.email}:`, err.message);
  }

  return {
    message: 'If the email is registered, a recovery link has been sent',
    resetToken: process.env.NODE_ENV !== 'production' ? rawResetToken : undefined,
  };
};

// Valida el token de recuperación, actualiza la contraseña con hash e invalida el token.
const resetPassword = async ({ token, password }) => {
  const tokenHash = hashToken(token);
  const user = await userRepository.findByPasswordResetToken(tokenHash);

  if (!user) {
    throw createError(400, 'Invalid or expired password reset token');
  }

  const passwordHash = await bcrypt.hash(password, 10);

  await userRepository.updateUser(user._id, {
    passwordHash,
    passwordResetTokenHash: null,
    passwordResetExpires: null,
    refreshTokenHashes: [],
  });

  return { message: 'Password has been reset successfully' };
};

module.exports = {
  register,
  verifyEmail,
  login,
  loginWithGoogle,
  refreshSession,
  logout,
  forgotPassword,
  resetPassword,
};
