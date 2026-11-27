const mongoose = require('mongoose');
const Event = require('../models/Event');

// Escapa caracteres especiales de expresiones regulares para evitar errores o inyección en $regex.
const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Busca un evento por su ObjectId e incluye los datos de su categoría y organizador.
const findById = (id) => {
  if (!mongoose.isValidObjectId(id)) return null;
  return Event.findById(id)
    .populate('category', 'name description')
    .populate('organizer', 'name email');
};

// Crea un nuevo documento Event en MongoDB.
const createEvent = async (data) => {
  const event = await Event.create(data);
  return findById(event._id);
};

// Actualiza un evento por su ObjectId y devuelve el documento modificado con referencias pobladas.
const updateEvent = (id, changes) => {
  if (!mongoose.isValidObjectId(id)) return null;
  return Event.findByIdAndUpdate(id, changes, { new: true })
    .populate('category', 'name description')
    .populate('organizer', 'name email');
};

// Descuenta un espacio disponible de forma atómica solo si el evento está publicado, no ha pasado y tiene cupo.
const decrementAvailableSpotAtomically = (eventId) => {
  if (!mongoose.isValidObjectId(eventId)) return null;
  return Event.findOneAndUpdate(
    {
      _id: eventId,
      status: 'published',
      date: { $gt: new Date() },
      availableSpots: { $gt: 0 },
    },
    {
      $inc: { availableSpots: -1 },
    },
    { new: true }
  );
};

// Incrementa un espacio disponible de forma atómica cuando se cancela una reservación.
const incrementAvailableSpotAtomically = (eventId) => {
  if (!mongoose.isValidObjectId(eventId)) return null;
  return Event.findOneAndUpdate(
    { _id: eventId },
    { $inc: { availableSpots: 1 } },
    { new: true }
  );
};

// Lista eventos aplicando filtros dinámicos, ordenamiento y paginación.
const listEvents = async ({
  category,
  location,
  search,
  status,
  organizer,
  dateFrom,
  dateTo,
  maxPrice,
  sortBy = 'date',
  sortOrder = 'asc',
  page = 1,
  limit = 10,
} = {}) => {
  const filter = {};

  if (status) {
    filter.status = status;
  }

  if (category && mongoose.isValidObjectId(category)) {
    filter.category = category;
  }

  if (organizer && mongoose.isValidObjectId(organizer)) {
    filter.organizer = organizer;
  }

  if (location) {
    filter.location = { $regex: escapeRegex(location), $options: 'i' };
  }

  if (search) {
    const safeSearch = escapeRegex(search);
    filter.$or = [
      { name: { $regex: safeSearch, $options: 'i' } },
      { description: { $regex: safeSearch, $options: 'i' } },
      { location: { $regex: safeSearch, $options: 'i' } },
    ];
  }

  if (dateFrom || dateTo) {
    filter.date = {};
    if (dateFrom) filter.date.$gte = new Date(dateFrom);
    if (dateTo) filter.date.$lte = new Date(dateTo);
  }

  if (maxPrice !== undefined && maxPrice !== '') {
    filter.price = { $lte: Number(maxPrice) };
  }

  const allowedSortFields = ['date', 'price', 'createdAt', 'name', 'averageRating'];
  const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'date';
  const order = sortOrder === 'desc' ? -1 : 1;

  const skip = (Number(page) - 1) * Number(limit);

  const [items, total] = await Promise.all([
    Event.find(filter)
      .populate('category', 'name description')
      .populate('organizer', 'name email')
      .sort({ [sortField]: order })
      .skip(skip)
      .limit(Number(limit)),
    Event.countDocuments(filter),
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
  createEvent,
  updateEvent,
  decrementAvailableSpotAtomically,
  incrementAvailableSpotAtomically,
  listEvents,
};
