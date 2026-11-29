const reviewService = require('../services/reviewService');

// Responde con la lista paginada de comentarios y calificaciones.
const list = async (req, res) => {
  const result = await reviewService.listReviews(req.query, req.user);
  res.json({ data: result });
};

// Publica un nuevo comentario y calificación y responde con estado 201.
const create = async (req, res) => {
  const review = await reviewService.createReview(req.body, req.user);
  res.status(201).json({ data: review });
};

// Actualiza un comentario propio del usuario autenticado.
const update = async (req, res) => {
  const review = await reviewService.updateReview(req.params.id, req.body, req.user);
  res.json({ data: review });
};

// Elimina un comentario propio o moderado por un administrador.
const remove = async (req, res) => {
  const review = await reviewService.removeReview(req.params.id, req.user);
  res.json({ data: review });
};

// Oculta o habilita un comentario como parte de la moderación administrativa.
const moderate = async (req, res) => {
  const review = await reviewService.moderateReview(req.params.id, req.body);
  res.json({ data: review });
};

module.exports = {
  list,
  create,
  update,
  remove,
  moderate,
};
