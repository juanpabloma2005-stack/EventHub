const { randomUUID } = require('node:crypto');

// Asigna un identificador único a cada petición y lo expone en la respuesta.
const requestId = (req, res, next) => {
  req.requestId = randomUUID();
  res.setHeader('X-Request-Id', req.requestId);
  next();
};

module.exports = requestId;
