const eventRepository = require('../repositories/eventRepository');
const categoryRepository = require('../repositories/categoryRepository');
const reservationRepository = require('../repositories/reservationRepository');
const emailService = require('./emailService');
const createError = require('../utils/createError');

// Verifica que el usuario sea el organizador dueño del evento o un administrador.
const ensureEventOwnership = (event, user) => {
  const organizerId = event.organizer._id
    ? event.organizer._id.toString()
    : event.organizer.toString();

  if (user.role !== 'Administrator' && organizerId !== user._id.toString()) {
    throw createError(403, 'You can only manage your own events');
  }
};

// Lista eventos restringiendo borradores o cancelados solo a su organizador o a un Administrador.
const listEvents = async (query = {}, user = null) => {
  const filters = { ...query };
  const isAdmin = user && user.role === 'Administrator';
  const isSameOrganizer = user && filters.organizer && filters.organizer === user._id.toString();

  if (!isAdmin && !isSameOrganizer) {
    filters.status = 'published';
  }

  return eventRepository.listEvents(filters);
};

// Obtiene el detalle de un evento y evita exponer borradores o cancelados al público general.
const getEventById = async (eventId, user = null) => {
  const event = await eventRepository.findById(eventId);
  if (!event) {
    throw createError(404, 'Event not found');
  }

  if (event.status !== 'published') {
    const organizerId = event.organizer._id
      ? event.organizer._id.toString()
      : event.organizer.toString();
    const canView = user && (user.role === 'Administrator' || organizerId === user._id.toString());
    if (!canView) {
      throw createError(404, 'Event not found');
    }
  }

  return event;
};

// Valida la categoría y la fecha y crea un nuevo evento asignado al organizador autenticado.
const createEvent = async (data, user) => {
  const category = await categoryRepository.findById(data.category);
  if (!category) {
    throw createError(404, 'Category not found');
  }

  const eventDate = new Date(data.date);
  if (eventDate <= new Date()) {
    throw createError(400, 'Event date must be in the future');
  }

  return eventRepository.createEvent({
    ...data,
    date: eventDate,
    availableSpots: data.maxCapacity,
    organizer: user._id,
  });
};

// Actualiza los datos de un evento ajustando los espacios disponibles si cambia la capacidad máxima.
const updateEvent = async (eventId, changes, user) => {
  const event = await eventRepository.findById(eventId);
  if (!event) {
    throw createError(404, 'Event not found');
  }

  ensureEventOwnership(event, user);

  if (changes.category) {
    const category = await categoryRepository.findById(changes.category);
    if (!category) {
      throw createError(404, 'Category not found');
    }
  }

  const updateData = { ...changes };

  if (changes.date) {
    const newDate = new Date(changes.date);
    if (newDate <= new Date()) {
      throw createError(400, 'Event date must be in the future');
    }
    updateData.date = newDate;
  }

  if (changes.maxCapacity !== undefined) {
    const reservedCount = event.maxCapacity - event.availableSpots;
    if (changes.maxCapacity < reservedCount) {
      throw createError(400, `Cannot reduce capacity below current reservations (${reservedCount})`);
    }
    updateData.availableSpots = changes.maxCapacity - reservedCount;
  }

  return eventRepository.updateEvent(eventId, updateData);
};

// Cambia el estado de un evento a publicado verificando permisos del organizador.
const publishEvent = async (eventId, user) => {
  const event = await eventRepository.findById(eventId);
  if (!event) {
    throw createError(404, 'Event not found');
  }

  ensureEventOwnership(event, user);

  if (event.status === 'cancelled') {
    throw createError(400, 'Cancelled events cannot be published');
  }

  return eventRepository.updateEvent(eventId, { status: 'published' });
};

// Cambia el estado de un evento a cancelado y cancela automáticamente sus reservaciones confirmadas.
const cancelEvent = async (eventId, user) => {
  const event = await eventRepository.findById(eventId);
  if (!event) {
    throw createError(404, 'Event not found');
  }

  ensureEventOwnership(event, user);

  const affectedReservations = await reservationRepository.cancelConfirmedByEvent(eventId);
  const restoredSpots = Math.min(event.maxCapacity, event.availableSpots + affectedReservations.length);

  const cancelledEvent = await eventRepository.updateEvent(eventId, {
    status: 'cancelled',
    availableSpots: restoredSpots,
  });

  for (const reservation of affectedReservations) {
    if (reservation.attendee && reservation.attendee.email) {
      try {
        await emailService.sendReservationCancellationEmail(
          reservation.attendee,
          event,
          reservation
        );
      } catch (err) {
        console.error(`Failed to send cancellation email to ${reservation.attendee.email}:`, err.message);
      }
    }
  }

  return cancelledEvent;
};

module.exports = {
  listEvents,
  getEventById,
  createEvent,
  updateEvent,
  publishEvent,
  cancelEvent,
  ensureEventOwnership,
};
