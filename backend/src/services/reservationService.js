const crypto = require('node:crypto');
const QRCode = require('qrcode');
const eventRepository = require('../repositories/eventRepository');
const reservationRepository = require('../repositories/reservationRepository');
const emailService = require('./emailService');
const createError = require('../utils/createError');
const Event = require('../models/Event');

// Crea una reservación garantizando atomicidad en MongoDB para evitar sobreventa por concurrencia.
const createReservation = async ({ eventId }, user) => {
  const event = await eventRepository.findById(eventId);

  if (!event) {
    throw createError(404, 'Event not found');
  }

  if (event.status !== 'published') {
    throw createError(400, 'Reservations are only allowed for published events');
  }

  if (new Date(event.date) <= new Date()) {
    throw createError(400, 'Cannot reserve spots for an event that has already finished');
  }

  const existingActive = await reservationRepository.findActiveByEventAndAttendee(
    eventId,
    user._id
  );
  if (existingActive) {
    throw createError(409, 'You already have an active reservation for this event');
  }

  // Operación atómica en MongoDB: solo descuenta si availableSpots > 0 en ese instante exacto.
  const updatedEvent = await eventRepository.decrementAvailableSpotAtomically(eventId);
  if (!updatedEvent) {
    throw createError(409, 'No available spots for this event');
  }

  const ticketCode = `TKT-${crypto.randomUUID().toUpperCase()}`;
  const qrPayload = JSON.stringify({
    ticketCode,
    eventId: event._id.toString(),
    attendeeId: user._id.toString(),
  });

  let reservation;
  try {
    const qrCodeDataUrl = await QRCode.toDataURL(qrPayload);

    reservation = await reservationRepository.createReservation({
      event: event._id,
      attendee: user._id,
      status: 'confirmed',
      ticketCode,
      qrCodeDataUrl,
    });
  } catch (err) {
    // Si ocurre un fallo inesperado al guardar la reserva, se restaura atómicamente el cupo.
    await eventRepository.incrementAvailableSpotAtomically(eventId);
    throw err;
  }

  try {
    await emailService.sendReservationConfirmationEmail(user, event, reservation);
  } catch (err) {
    console.error(`Failed to send reservation confirmation email to ${user.email}:`, err.message);
  }

  return reservation;
};

// Obtiene una reservación por su identificador verificando que pertenezca al usuario, organizador o administrador.
const getReservationById = async (reservationId, user) => {
  const reservation = await reservationRepository.findById(reservationId);
  if (!reservation) {
    throw createError(404, 'Reservation not found');
  }

  const isAttendee = reservation.attendee._id.toString() === user._id.toString();
  const organizerId = reservation.event.organizer._id
    ? reservation.event.organizer._id.toString()
    : reservation.event.organizer.toString();
  const isOrganizer = organizerId === user._id.toString();
  const isAdmin = user.role === 'Administrator';

  if (!isAttendee && !isOrganizer && !isAdmin) {
    throw createError(403, 'You do not have permission to view this reservation');
  }

  return reservation;
};

// Lista el historial de reservaciones y entradas digitales del usuario autenticado.
const listMyReservations = async (user, query = {}) => {
  return reservationRepository.listReservations({
    ...query,
    attendee: user._id,
  });
};

// Lista todas las reservaciones de los eventos que pertenecen al organizador o de todo el sistema si es Admin.
const listOrganizerOrAdminReservations = async (user, query = {}) => {
  if (user.role === 'Administrator') {
    return reservationRepository.listReservations(query);
  }

  const organizerEvents = await Event.find({ organizer: user._id }).select('_id');
  const eventIds = organizerEvents.map((e) => e._id);

  if (query.event) {
    const ownsRequestedEvent = eventIds.some((id) => id.toString() === query.event);
    if (!ownsRequestedEvent) {
      throw createError(403, 'You can only view reservations for your own events');
    }
    return reservationRepository.listReservations(query);
  }

  return reservationRepository.listReservations({
    ...query,
    eventIds,
  });
};

// Cancela una reservación confirmada antes de que ocurra el evento y libera el espacio atómicamente.
const cancelReservation = async (reservationId, user) => {
  const reservation = await reservationRepository.findById(reservationId);
  if (!reservation) {
    throw createError(404, 'Reservation not found');
  }

  const isAttendee = reservation.attendee._id.toString() === user._id.toString();
  const isAdmin = user.role === 'Administrator';

  if (!isAttendee && !isAdmin) {
    throw createError(403, 'You can only cancel your own reservations');
  }

  if (reservation.status !== 'confirmed') {
    throw createError(400, `Cannot cancel a reservation with status '${reservation.status}'`);
  }

  if (new Date(reservation.event.date) <= new Date()) {
    throw createError(400, 'Cannot cancel a reservation for an event that has already started or finished');
  }

  const cancelled = await reservationRepository.cancelConfirmedReservationAtomically(reservationId);
  if (!cancelled) {
    throw createError(409, 'Reservation could not be cancelled');
  }

  await eventRepository.incrementAvailableSpotAtomically(reservation.event._id);

  try {
    await emailService.sendReservationCancellationEmail(reservation.attendee, reservation.event, cancelled);
  } catch (err) {
    console.error(`Failed to send reservation cancellation email to ${reservation.attendee?.email}:`, err.message);
  }

  return cancelled;
};

// Verifica y consume una entrada digital mediante su código QR evitando que se utilice más de una vez.
const validateAndUseTicket = async ({ ticketCode }, user) => {
  const reservation = await reservationRepository.findByTicketCode(ticketCode);
  if (!reservation) {
    throw createError(404, 'Ticket not found');
  }

  const organizerId = reservation.event.organizer._id
    ? reservation.event.organizer._id.toString()
    : reservation.event.organizer.toString();

  if (user.role !== 'Administrator' && organizerId !== user._id.toString()) {
    throw createError(403, 'Only the event organizer or an administrator can validate this ticket');
  }

  if (reservation.status === 'cancelled') {
    throw createError(400, 'Ticket belongs to a cancelled reservation');
  }

  if (reservation.status === 'used') {
    throw createError(409, 'Ticket has already been used');
  }

  const usedReservation = await reservationRepository.markTicketUsedAtomically(ticketCode);
  if (!usedReservation) {
    throw createError(409, 'Ticket has already been used');
  }

  return usedReservation;
};

module.exports = {
  createReservation,
  getReservationById,
  listMyReservations,
  listOrganizerOrAdminReservations,
  cancelReservation,
  validateAndUseTicket,
};
