const mongoose = require('mongoose');

// Define la estructura, índices y reglas de validación del documento Review.
const reviewSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    comment: {
      type: String,
      required: true,
      trim: true,
    },
    isModerated: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Evita que un mismo usuario publique más de una calificación por evento.
reviewSchema.index({ event: 1, author: 1 }, { unique: true });

// Exporta el modelo Review para consultas y escrituras sobre la colección reviews.
module.exports = mongoose.model('Review', reviewSchema);
