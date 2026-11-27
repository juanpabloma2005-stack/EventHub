const jwt = require('jsonwebtoken');
const createError = require('../utils/createError');
const userRepository = require('../repositories/userRepository');

// Verifica el token JWT de acceso y adjunta el usuario autenticado a la petición.
const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw createError(401, 'Authentication token is required');
  }

  const token = authHeader.slice(7).trim();
  if (process.env.NODE_ENV === 'production' && !process.env.JWT_ACCESS_SECRET) {
    throw createError(500, 'JWT_ACCESS_SECRET must be configured in production');
  }
  const secret = process.env.JWT_ACCESS_SECRET || 'dev_access_secret';

  let payload;
  try {
    payload = jwt.verify(token, secret);
  } catch (err) {
    throw createError(401, 'Invalid or expired authentication token');
  }

  const user = await userRepository.findById(payload.sub);
  if (!user || !user.isActive) {
    throw createError(401, 'User account not found or inactive');
  }

  req.user = user;
  next();
};

// Verifica opcionalmente el token JWT sin bloquear la petición si no viene autenticado.
const optionalAuthenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }

  const token = authHeader.slice(7).trim();
  const secret = process.env.JWT_ACCESS_SECRET || 'dev_access_secret';

  try {
    const payload = jwt.verify(token, secret);
    const user = await userRepository.findById(payload.sub);
    req.user = user && user.isActive ? user : null;
  } catch (err) {
    req.user = null;
  }

  next();
};

// Verifica que el usuario autenticado tenga uno de los roles permitidos.
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      throw createError(401, 'Authentication is required');
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw createError(403, 'You do not have permission to perform this action');
    }

    next();
  };
};

module.exports = {
  authenticate,
  optionalAuthenticate,
  authorize,
};
