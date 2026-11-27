const createError = require('../utils/createError');

// Valida los datos de entrada (body, query o params) usando un esquema de Zod.
const validate = (schema, source = 'body') => {
  return (req, res, next) => {
    const result = schema.safeParse(req[source] ?? {});

    if (!result.success) {
      const firstIssue = result.error.issues[0];
      const field = firstIssue.path.join('.');
      const message = field ? `${field}: ${firstIssue.message}` : firstIssue.message;
      throw createError(400, message);
    }

    req[source] = result.data;
    next();
  };
};

module.exports = validate;
