const mongoose = require('mongoose');
const Reservation = require('../models/Reservation');

// Busca una reservación por su ObjectId e incluye datos del evento y del asistente.
const findById = (id) => {
  if (!mongoose.isValidObjectId(id)) return null;
  return Reservation.findById(id)
    .populate({
      path: 'event',
      populate: [
        { path: 'category', select: 'name' },
        { path: 'organizer', select: 'name email' },
      ],
    })
    .populate('attendee', 'name email');
};

// Busca una reservación por el código único de su entrada digital.
const findByTicketCode = (ticketCode) => {
  return Reservation.findOne({ ticketCode })
    .populate({
      path: 'event',
      populate: [
        { path: 'category', select: 'name' },
        { path: 'organizer', select: 'name email' },
      ],
    })
    .populate('attendee', 'name email');
};

// Verifica si un usuario ya tiene una reservación activa (confirmada o usada) en un evento.
const findActiveByEventAndAttendee = (eventId, attendeeId) => {
  if (!mongoose.isValidObjectId(eventId) || !mongoose.isValidObjectId(attendeeId)) {
    return null;
  }
  return Reservation.findOne({
    event: eventId,
    attendee: attendeeId,
    status: { $in: ['confirmed', 'used'] },
  });
};

// Crea un nuevo documento Reservation y devuelve sus referencias pobladas.
const createReservation = async (data) => {
  const reservation = await Reservation.create(data);
  return findById(reservation._id);
};

// Cambia atómicamente el estado de una reservación confirmada a cancelada.
const cancelConfirmedReservationAtomically = (id) => {
  if (!mongoose.isValidObjectId(id)) return null;
  return Reservation.findOneAndUpdate(
    { _id: id, status: 'confirmed' },
    { status: 'cancelled', cancelledAt: new Date() },
    { new: true }
  )
    .populate({
      path: 'event',
      populate: [
        { path: 'category', select: 'name' },
        { path: 'organizer', select: 'name email' },
      ],
    })
    .populate('attendee', 'name email');
};

// Marca atómicamente una entrada confirmada como usada para evitar que se utilice dos veces.
const markTicketUsedAtomically = (ticketCode) => {
  return Reservation.findOneAndUpdate(
    { ticketCode, status: 'confirmed' },
    { status: 'used', usedAt: new Date() },
    { new: true }
  )
    .populate({
      path: 'event',
      populate: [
        { path: 'category', select: 'name' },
        { path: 'organizer', select: 'name email' },
      ],
    })
    .populate('attendee', 'name email');
};

// Lista reservaciones con filtros por asistente, evento o estado y paginación.
const listReservations = async ({
  attendee,
  event,
  eventIds,
  status,
  page = 1,
  limit = 10,
} = {}) => {
  const filter = {};

  if (attendee && mongoose.isValidObjectId(attendee)) {
    filter.attendee = attendee;
  }

  if (event && mongoose.isValidObjectId(event)) {
    filter.event = event;
  } else if (Array.isArray(eventIds)) {
    filter.event = { $in: eventIds };
  }

  if (status) {
    filter.status = status;
  }

  const skip = (Number(page) - 1) * Number(limit);

  const [items, total] = await Promise.all([
    Reservation.find(filter)
      .populate({
        path: 'event',
        populate: [
          { path: 'category', select: 'name' },
          { path: 'organizer', select: 'name email' },
        ],
      })
      .populate('attendee', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit)),
    Reservation.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page: Number(page),
    limit: Number(limit),
    totalPages: Math.ceil(total / Number(limit)) || 1,
  };
};

// Cancela todas las reservaciones confirmadas asociadas a un evento cancelado y las devuelve pobladas.
const cancelConfirmedByEvent = async (eventId) => {
  if (!mongoose.isValidObjectId(eventId)) return [];

  const confirmedReservations = await Reservation.find({
    event: eventId,
    status: 'confirmed',
  }).populate('attendee', 'name email');

  if (confirmedReservations.length > 0) {
    await Reservation.updateMany(
      { event: eventId, status: 'confirmed' },
      { $set: { status: 'cancelled', cancelledAt: new Date() } }
    );
  }

  return confirmedReservations;
};

module.exports = {
  findById,
  findByTicketCode,
  findActiveByEventAndAttendee,
  createReservation,
  cancelConfirmedReservationAtomically,
  markTicketUsedAtomically,
  cancelConfirmedByEvent,
  listReservations,
};
