const { z } = require('zod');

// Esquema para validar la creación de un comentario y calificación.
const createReviewSchema = z.object({
  eventId: z.string().trim().min(1, 'Event ID is required'),
  rating: z.coerce.number().int().min(1, 'Rating must be between 1 and 5').max(5, 'Rating must be between 1 and 5'),
  comment: z.string().trim().min(3, 'Comment must have at least 3 characters'),
});

// Esquema para validar la edición de un comentario propio.
const updateReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5).optional(),
  comment: z.string().trim().min(3).optional(),
});

// Esquema para validar la moderación de un comentario por parte de un administrador.
const moderateReviewSchema = z.object({
  isModerated: z.boolean(),
});

module.exports = {
  createReviewSchema,
  updateReviewSchema,
  moderateReviewSchema,
};
