const reviewRepository = require('../repositories/reviewRepository');
const eventRepository = require('../repositories/eventRepository');
const reservationRepository = require('../repositories/reservationRepository');
const createError = require('../utils/createError');

// Lista los comentarios de un evento o todos para moderación administrativa.
const listReviews = async (query = {}, user = null) => {
  const includeModerated = user && user.role === 'Administrator' && query.includeModerated === 'true';
  return reviewRepository.listReviews({
    ...query,
    includeModerated,
  });
};

// Crea un comentario verificando que el usuario tenga una reservación válida para ese evento.
const createReview = async ({ eventId, rating, comment }, user) => {
  const event = await eventRepository.findById(eventId);
  if (!event) {
    throw createError(404, 'Event not found');
  }

  const reservation = await reservationRepository.findActiveByEventAndAttendee(eventId, user._id);
  if (!reservation) {
    throw createError(403, 'You can only review events for which you have a confirmed or used reservation');
  }

  const existingReview = await reviewRepository.findByEventAndAuthor(eventId, user._id);
  if (existingReview) {
    throw createError(409, 'You have already published a review for this event');
  }

  const review = await reviewRepository.createReview({
    event: eventId,
    author: user._id,
    rating,
    comment,
  });

  await reviewRepository.recalculateEventRating(eventId);

  return review;
};

// Actualiza un comentario verificando que pertenezca al usuario autenticado y recalcula el promedio.
const updateReview = async (reviewId, changes, user) => {
  const review = await reviewRepository.findById(reviewId);
  if (!review) {
    throw createError(404, 'Review not found');
  }

  if (review.author._id.toString() !== user._id.toString()) {
    throw createError(403, 'You can only edit your own reviews');
  }

  const updated = await reviewRepository.updateReview(reviewId, changes);
  await reviewRepository.recalculateEventRating(review.event._id);

  return updated;
};

// Elimina un comentario propio o cualquier comentario si el usuario es Administrador.
const removeReview = async (reviewId, user) => {
  const review = await reviewRepository.findById(reviewId);
  if (!review) {
    throw createError(404, 'Review not found');
  }

  const isAuthor = review.author._id.toString() === user._id.toString();
  const isAdmin = user.role === 'Administrator';

  if (!isAuthor && !isAdmin) {
    throw createError(403, 'You do not have permission to delete this review');
  }

  await reviewRepository.removeReview(reviewId);
  await reviewRepository.recalculateEventRating(review.event._id);

  return review;
};

// Modera (oculta o restaura) un comentario por parte de un Administrador y recalcula el promedio.
const moderateReview = async (reviewId, { isModerated }) => {
  const review = await reviewRepository.findById(reviewId);
  if (!review) {
    throw createError(404, 'Review not found');
  }

  const updated = await reviewRepository.updateReview(reviewId, { isModerated });
  await reviewRepository.recalculateEventRating(review.event._id);

  return updated;
};

module.exports = {
  listReviews,
  createReview,
  updateReview,
  removeReview,
  moderateReview,
};
