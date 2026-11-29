const mongoose = require('mongoose');
const Review = require('../models/Review');
const Event = require('../models/Event');

// Busca un comentario por su ObjectId e incluye datos del autor y del evento.
const findById = (id) => {
  if (!mongoose.isValidObjectId(id)) return null;
  return Review.findById(id)
    .populate('author', 'name email')
    .populate('event', 'name');
};

// Busca si un usuario ya publicó una calificación en un evento específico.
const findByEventAndAuthor = (eventId, authorId) => {
  if (!mongoose.isValidObjectId(eventId) || !mongoose.isValidObjectId(authorId)) {
    return null;
  }
  return Review.findOne({ event: eventId, author: authorId });
};

// Crea un nuevo documento Review y devuelve sus referencias pobladas.
const createReview = async (data) => {
  const review = await Review.create(data);
  return findById(review._id);
};

// Actualiza un comentario existente por su ObjectId.
const updateReview = (id, changes) => {
  if (!mongoose.isValidObjectId(id)) return null;
  return Review.findByIdAndUpdate(id, changes, { new: true })
    .populate('author', 'name email')
    .populate('event', 'name');
};

// Elimina un comentario por su ObjectId.
const removeReview = (id) => {
  if (!mongoose.isValidObjectId(id)) return null;
  return Review.findByIdAndDelete(id);
};

// Recalcula el promedio de calificación y total de reseñas de un evento mediante agregación en MongoDB.
const recalculateEventRating = async (eventId) => {
  if (!mongoose.isValidObjectId(eventId)) return;

  const objectId = new mongoose.Types.ObjectId(eventId);
  const stats = await Review.aggregate([
    { $match: { event: objectId, isModerated: false } },
    {
      $group: {
        _id: '$event',
        averageRating: { $avg: '$rating' },
        reviewCount: { $sum: 1 },
      },
    },
  ]);

  const averageRating = stats.length > 0 ? Number(stats[0].averageRating.toFixed(2)) : 0;
  const reviewCount = stats.length > 0 ? stats[0].reviewCount : 0;

  await Event.findByIdAndUpdate(eventId, {
    averageRating,
    reviewCount,
  });

  return { averageRating, reviewCount };
};

// Lista comentarios de un evento o de toda la plataforma con paginación.
const listReviews = async ({ eventId, includeModerated = false, page = 1, limit = 10 } = {}) => {
  const filter = {};

  if (eventId && mongoose.isValidObjectId(eventId)) {
    filter.event = eventId;
  }

  if (!includeModerated) {
    filter.isModerated = false;
  }

  const skip = (Number(page) - 1) * Number(limit);

  const [items, total] = await Promise.all([
    Review.find(filter)
      .populate('author', 'name email')
      .populate('event', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit)),
    Review.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page: Number(page),
    limit: Number(limit),
    totalPages: Math.ceil(total / Number(limit)) || 1,
  };
};

module.exports = {
  findById,
  findByEventAndAuthor,
  createReview,
  updateReview,
  removeReview,
  recalculateEventRating,
  listReviews,
};
