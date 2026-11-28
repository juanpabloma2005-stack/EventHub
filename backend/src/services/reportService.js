const Event = require('../models/Event');
const Reservation = require('../models/Reservation');
const storageService = require('./storageService');
const emailService = require('./emailService');
const eventService = require('./eventService');
const createError = require('../utils/createError');

// Convierte los datos de un evento y sus reservaciones en contenido CSV estructurado.
const buildEventCsvContent = (event, reservations, summary) => {
  const lines = [
    'Report Type,Event Reservations Report',
    `Event ID,${event._id}`,
    `Event Name,"${String(event.name).replace(/"/g, '""')}"`,
    `Location,"${String(event.location).replace(/"/g, '""')}"`,
    `Date,${new Date(event.date).toISOString()}`,
    `Status,${event.status}`,
    `Max Capacity,${summary.maxCapacity}`,
    `Available Spots,${summary.availableSpots}`,
    `Occupied Spots,${summary.occupiedSpots}`,
    `Occupancy Percentage,${summary.occupancyPercentage}%`,
    `Confirmed Reservations,${summary.confirmedCount}`,
    `Used Tickets,${summary.usedCount}`,
    `Cancelled Reservations,${summary.cancelledCount}`,
    `Estimated Revenue,${summary.estimatedRevenue}`,
    '',
    'Ticket Code,Attendee Name,Attendee Email,Status,Reserved At,Used At',
  ];

  for (const r of reservations) {
    const attendeeName = r.attendee ? String(r.attendee.name).replace(/"/g, '""') : '';
    const attendeeEmail = r.attendee ? r.attendee.email : '';
    const reservedAt = r.createdAt ? new Date(r.createdAt).toISOString() : '';
    const usedAt = r.usedAt ? new Date(r.usedAt).toISOString() : '';
    lines.push(
      `${r.ticketCode},"${attendeeName}",${attendeeEmail},${r.status},${reservedAt},${usedAt}`
    );
  }

  return lines.join('\n');
};

// Solicita a la función AWS Lambda (vía API Gateway) generar y guardar en S3 el reporte de un evento.
const generateEventReport = async (eventId, user) => {
  const event = await eventService.getEventById(eventId);
  eventService.ensureEventOwnership(event, user);

  const reservations = await Reservation.find({ event: event._id })
    .populate('attendee', 'name email')
    .sort({ createdAt: -1 });

  const occupiedSpots = event.maxCapacity - event.availableSpots;
  const occupancyPercentage = event.maxCapacity > 0
    ? Number(((occupiedSpots / event.maxCapacity) * 100).toFixed(2))
    : 0;

  const confirmedCount = reservations.filter((r) => r.status === 'confirmed').length;
  const usedCount = reservations.filter((r) => r.status === 'used').length;
  const cancelledCount = reservations.filter((r) => r.status === 'cancelled').length;
  const estimatedRevenue = (confirmedCount + usedCount) * (event.price || 0);

  const summary = {
    maxCapacity: event.maxCapacity,
    availableSpots: event.availableSpots,
    occupiedSpots,
    occupancyPercentage,
    confirmedCount,
    usedCount,
    cancelledCount,
    estimatedRevenue,
  };

  const payload = {
    event: {
      _id: event._id.toString(),
      name: event.name,
      location: event.location,
      date: event.date,
      status: event.status,
      price: event.price,
    },
    summary,
    reservations: reservations.map((r) => ({
      ticketCode: r.ticketCode,
      attendee: r.attendee ? { name: r.attendee.name, email: r.attendee.email } : null,
      status: r.status,
      createdAt: r.createdAt,
      usedAt: r.usedAt,
    })),
  };

  const apiGatewayUrl = process.env.AWS_REPORT_API_GATEWAY_URL;

  // Si está configurada la URL de API Gateway en AWS, invoca la función Lambda externa (RC-01 y RC-02).
  if (apiGatewayUrl && process.env.NODE_ENV !== 'test') {
    const response = await fetch(apiGatewayUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw createError(502, `Serverless report function returned status ${response.status}`);
    }

    const lambdaResult = await response.json();
    return {
      source: 'aws-lambda-apigateway',
      summary,
      ...lambdaResult,
    };
  }

  // Fallback local/test que ejecuta la misma generación CSV y almacenamiento en S3 cuando no hay API Gateway configurado.
  const csvContent = buildEventCsvContent(event, reservations, summary);
  const key = `reports/event-${event._id}-${Date.now()}.csv`;
  const uploadResult = await storageService.uploadBuffer({
    key,
    body: Buffer.from(csvContent, 'utf-8'),
    contentType: 'text/csv',
  });
  const downloadResult = await storageService.createPresignedDownloadUrl(key);

  return {
    source: 'local-fallback',
    key: uploadResult.key,
    fileUrl: uploadResult.fileUrl,
    downloadUrl: downloadResult.downloadUrl,
    summary,
    csvPreview: csvContent,
  };
};

// Ejecuta el proceso automatizado de reportes diarios y recordatorios de eventos próximos (RC-04 y RF-10).
const runDailyScheduledSummary = async () => {
  const now = new Date();
  const next48Hours = new Date(now.getTime() + 48 * 60 * 60 * 1000);

  const events = await Event.find({ status: 'published' })
    .populate('organizer', 'name email');

  const organizerMap = new Map();
  let remindersSent = 0;

  for (const event of events) {
    if (!event.organizer || !event.organizer.email) continue;

    const orgId = event.organizer._id.toString();
    if (!organizerMap.has(orgId)) {
      organizerMap.set(orgId, {
        organizer: event.organizer,
        events: [],
      });
    }
    organizerMap.get(orgId).events.push(event);

    // Si el evento ocurre en las próximas 48 horas, envía recordatorio a los asistentes confirmados (RF-10).
    if (event.date > now && event.date <= next48Hours) {
      const upcomingReservations = await Reservation.find({
        event: event._id,
        status: 'confirmed',
      }).populate('attendee', 'name email');

      for (const reservation of upcomingReservations) {
        if (reservation.attendee && reservation.attendee.email) {
          try {
            await emailService.sendEventReminderEmail(reservation.attendee, event);
            remindersSent++;
          } catch (err) {
            console.error(`Failed to send reminder email to ${reservation.attendee.email}:`, err.message);
          }
        }
      }
    }
  }

  const reportsGenerated = [];

  for (const [orgId, entry] of organizerMap.entries()) {
    const { organizer, events: orgEvents } = entry;
    const eventIds = orgEvents.map((e) => e._id);
    const reservationsCount = await Reservation.countDocuments({
      event: { $in: eventIds },
      status: { $in: ['confirmed', 'used'] },
    });

    const lines = [
      'Daily Organizer Report',
      `Organizer,"${organizer.name}"`,
      `Email,${organizer.email}`,
      `Generated At,${now.toISOString()}`,
      `Active Published Events,${orgEvents.length}`,
      `Total Active Reservations,${reservationsCount}`,
      '',
      'Event ID,Event Name,Date,Max Capacity,Available Spots,Occupied Spots',
    ];

    for (const ev of orgEvents) {
      const occupied = ev.maxCapacity - ev.availableSpots;
      lines.push(
        `${ev._id},"${String(ev.name).replace(/"/g, '""')}",${new Date(ev.date).toISOString()},${ev.maxCapacity},${ev.availableSpots},${occupied}`
      );
    }

    const csvContent = lines.join('\n');
    const key = `reports/daily-organizer-${orgId}-${now.toISOString().slice(0, 10)}.csv`;

    const uploaded = await storageService.uploadBuffer({
      key,
      body: Buffer.from(csvContent, 'utf-8'),
      contentType: 'text/csv',
    });

    const downloadResult = await storageService.createPresignedDownloadUrl(key);
    const reportLink = downloadResult.downloadUrl || uploaded.fileUrl;

    try {
      await emailService.sendEmail({
        to: organizer.email,
        subject: 'EventHub - Reporte Diario Automático de tus Eventos',
        text: `Hola ${organizer.name}, tu reporte diario ha sido generado. Tienes ${orgEvents.length} eventos activos y ${reservationsCount} reservaciones confirmadas. Descargar: ${reportLink}`,
        html: `
        <h2>Reporte Diario Automático - EventHub</h2>
        <p>Hola <strong>${organizer.name}</strong>, se ha generado tu reporte diario automático:</p>
        <ul>
          <li><strong>Eventos publicados:</strong> ${orgEvents.length}</li>
          <li><strong>Reservaciones activas totales:</strong> ${reservationsCount}</li>
          <li><strong>Descargar reporte:</strong> <a href="${reportLink}">${uploaded.key}</a></li>
        </ul>
      `,
      });
    } catch (err) {
      console.error(`Failed to send daily report email to ${organizer.email}:`, err.message);
    }

    reportsGenerated.push({
      organizerId: orgId,
      organizerEmail: organizer.email,
      key: uploaded.key,
      fileUrl: uploaded.fileUrl,
    });
  }

  return {
    executedAt: now.toISOString(),
    organizersNotified: reportsGenerated.length,
    remindersSent,
    reports: reportsGenerated,
  };
};

module.exports = {
  buildEventCsvContent,
  generateEventReport,
  runDailyScheduledSummary,
};
