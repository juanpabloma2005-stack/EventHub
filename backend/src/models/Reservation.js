const mongoose = require('mongoose');

// Define la estructura, índices y reglas de validación del documento Reservation.
const reservationSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    attendee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['confirmed', 'cancelled', 'used'],
      default: 'confirmed',
      index: true,
    },
    ticketCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    qrCodeDataUrl: {
      type: String,
      required: true,
    },
    usedAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Índice compuesto para consultar rápidamente reservaciones activas de un usuario en un evento.
reservationSchema.index({ event: 1, attendee: 1, status: 1 });

// Exporta el modelo Reservation para consultas y escrituras sobre la colección reservations.
module.exports = mongoose.model('Reservation', reservationSchema);
