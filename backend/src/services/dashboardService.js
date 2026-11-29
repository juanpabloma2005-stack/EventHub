const mongoose = require('mongoose');
const User = require('../models/User');
const Event = require('../models/Event');
const Reservation = require('../models/Reservation');
const Category = require('../models/Category');
const Review = require('../models/Review');

// Calcula las métricas y estadísticas reales en MongoDB para el dashboard de un organizador (RF-08).
const getOrganizerDashboard = async (organizerId) => {
  const objectId = new mongoose.Types.ObjectId(organizerId);
  const now = new Date();

  const events = await Event.find({ organizer: objectId })
    .populate('category', 'name')
    .sort({ date: 1 });

  const eventIds = events.map((e) => e._id);

  const totalEventsCreated = events.length;
  const activeEvents = events.filter(
    (e) => e.status === 'published' && new Date(e.date) > now
  ).length;
  const upcomingEvents = events.filter(
    (e) => e.status === 'published' && new Date(e.date) > now
  ).slice(0, 5);

  const totalMaxCapacity = events.reduce((acc, e) => acc + e.maxCapacity, 0);
  const totalAvailableSpots = events.reduce((acc, e) => acc + e.availableSpots, 0);
  const totalOccupiedSpots = totalMaxCapacity - totalAvailableSpots;
  const occupancyPercentage = totalMaxCapacity > 0
    ? Number(((totalOccupiedSpots / totalMaxCapacity) * 100).toFixed(2))
    : 0;

  // Agregación en MongoDB para contar reservaciones por estado en los eventos del organizador.
  const reservationStatsRaw = await Reservation.aggregate([
    { $match: { event: { $in: eventIds } } },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
      },
    },
  ]);

  const reservationStats = {
    confirmed: 0,
    used: 0,
    cancelled: 0,
    total: 0,
  };

  for (const item of reservationStatsRaw) {
    reservationStats[item._id] = item.count;
    reservationStats.total += item.count;
  }

  const eventBreakdown = events.map((e) => {
    const occupied = e.maxCapacity - e.availableSpots;
    const rate = e.maxCapacity > 0 ? Number(((occupied / e.maxCapacity) * 100).toFixed(2)) : 0;
    return {
      _id: e._id,
      name: e.name,
      date: e.date,
      status: e.status,
      category: e.category ? e.category.name : '',
      maxCapacity: e.maxCapacity,
      availableSpots: e.availableSpots,
      occupiedSpots: occupied,
      occupancyPercentage: rate,
    };
  });

  return {
    totalEventsCreated,
    activeEvents,
    totalReservations: reservationStats.total,
    activeReservations: reservationStats.confirmed + reservationStats.used,
    totalAvailableSpots,
    totalMaxCapacity,
    occupancyPercentage,
    reservationStats,
    upcomingEvents,
    eventBreakdown,
  };
};

// Calcula las estadísticas generales de toda la plataforma para el panel administrativo (RF-09).
const getAdminDashboard = async () => {
  const [
    usersByRoleRaw,
    eventsByStatusRaw,
    reservationsByStatusRaw,
    totalCategories,
    totalReviews,
    moderatedReviews,
  ] = await Promise.all([
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    Event.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalCapacity: { $sum: '$maxCapacity' },
          totalAvailable: { $sum: '$availableSpots' },
        },
      },
    ]),
    Reservation.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Category.countDocuments(),
    Review.countDocuments(),
    Review.countDocuments({ isModerated: true }),
  ]);

  const usersByRole = { Administrator: 0, Organizer: 0, Attendee: 0, total: 0 };
  for (const item of usersByRoleRaw) {
    usersByRole[item._id] = item.count;
    usersByRole.total += item.count;
  }

  const eventsByStatus = { draft: 0, published: 0, cancelled: 0, total: 0 };
  let globalCapacity = 0;
  let globalAvailable = 0;
  for (const item of eventsByStatusRaw) {
    eventsByStatus[item._id] = item.count;
    eventsByStatus.total += item.count;
    globalCapacity += item.totalCapacity || 0;
    globalAvailable += item.totalAvailable || 0;
  }

  const reservationsByStatus = { confirmed: 0, used: 0, cancelled: 0, total: 0 };
  for (const item of reservationsByStatusRaw) {
    reservationsByStatus[item._id] = item.count;
    reservationsByStatus.total += item.count;
  }

  const globalOccupancyPercentage = globalCapacity > 0
    ? Number((((globalCapacity - globalAvailable) / globalCapacity) * 100).toFixed(2))
    : 0;

  return {
    users: usersByRole,
    organizersCount: usersByRole.Organizer,
    events: eventsByStatus,
    reservations: reservationsByStatus,
    categoriesCount: totalCategories,
    reviews: {
      total: totalReviews,
      moderated: moderatedReviews,
    },
    globalOccupancyPercentage,
  };
};

module.exports = {
  getOrganizerDashboard,
  getAdminDashboard,
};
