// Convierte errores de la aplicación en respuestas HTTP con un formato común.
const errorHandler = (error, req, res, next) => {
  const status = error.statusCode || 500;
  const isProduction = process.env.NODE_ENV === 'production';

  const message = status === 500 && isProduction
    ? 'Internal server error'
    : (error.message || 'Internal server error');

  res.status(status).json({
    error: message,
    requestId: req.requestId,
  });
};

module.exports = errorHandler;
