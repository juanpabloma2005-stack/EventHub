const rateLimit = require('express-rate-limit');

// Limita la cantidad de peticiones generales por IP para proteger la API.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 150,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later' },
});

// Limita los intentos en rutas de autenticación para prevenir ataques de fuerza bruta.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts, please try again later' },
});

module.exports = {
  apiLimiter,
  authLimiter,
};
