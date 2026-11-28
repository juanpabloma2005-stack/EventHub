const { z } = require('zod');

// Esquema para validar la solicitud de creación de una reservación.
const createReservationSchema = z.object({
  eventId: z.string().trim().min(1, 'Event ID is required'),
});

// Esquema para validar el código de una entrada digital durante el control de acceso.
const validateTicketSchema = z.object({
  ticketCode: z.string().trim().min(1, 'Ticket code is required'),
});

module.exports = {
  createReservationSchema,
  validateTicketSchema,
};
