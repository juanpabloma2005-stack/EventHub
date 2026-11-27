// Crea un error con código HTTP para que el middleware lo convierta en respuesta.
const createError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

module.exports = createError;
