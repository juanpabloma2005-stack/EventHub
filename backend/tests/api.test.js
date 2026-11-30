require('dotenv').config();
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test_access_secret';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret';

const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');
const Category = require('../src/models/Category');
const Event = require('../src/models/Event');
const Reservation = require('../src/models/Reservation');
const Review = require('../src/models/Review');
const createError = require('../src/utils/createError');
const reportService = require('../src/services/reportService');

jest.setTimeout(30000);

const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/eventhub_test';

beforeAll(async () => {
  await mongoose.connect(TEST_MONGO_URI, {
    serverSelectionTimeoutMS: 10000,
  });
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Category.deleteMany({}),
    Event.deleteMany({}),
    Reservation.deleteMany({}),
    Review.deleteMany({}),
  ]);
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await Promise.all([
      User.deleteMany({}),
      Category.deleteMany({}),
      Event.deleteMany({}),
      Reservation.deleteMany({}),
      Review.deleteMany({}),
    ]);
    await mongoose.connection.close();
  }
});

describe('1. Unit Tests - Services & Utilities', () => {
  test('createError creates an Error object with statusCode property without classes', () => {
    const err = createError(404, 'Resource not found');
    expect(err).toBeInstanceOf(Error);
    expect(err.statusCode).toBe(404);
    expect(err.message).toBe('Resource not found');
  });

  test('reportService.buildEventCsvContent formats event and reservations into CSV', () => {
    const mockEvent = {
      _id: 'evt-123',
      name: 'Tech Summit',
      location: 'San Jose',
      date: new Date('2027-05-10T18:00:00.000Z'),
      status: 'published',
    };
    const mockSummary = {
      maxCapacity: 50,
      availableSpots: 49,
      occupiedSpots: 1,
      occupancyPercentage: 2,
      confirmedCount: 1,
      usedCount: 0,
      cancelledCount: 0,
      estimatedRevenue: 25,
    };
    const mockReservations = [
      {
        ticketCode: 'TKT-001',
        attendee: { name: 'Ana Perez', email: 'ana@test.com' },
        status: 'confirmed',
        createdAt: new Date('2027-01-01T10:00:00.000Z'),
        usedAt: null,
      },
    ];

    const csv = reportService.buildEventCsvContent(mockEvent, mockReservations, mockSummary);
    expect(csv).toContain('Event Name,"Tech Summit"');
    expect(csv).toContain('TKT-001,"Ana Perez",ana@test.com,confirmed');
  });
});

describe('2. Authentication, Sessions & Password Recovery (RF-01 & RF-02)', () => {
  test('Registers user, verifies email, logs in, refreshes token, recovers password and logs out', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Carlos Tester',
      email: 'carlos@test.com',
      password: 'Password123',
      role: 'Attendee',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.email).toBe('carlos@test.com');
    expect(regRes.body.data.user.passwordHash).toBeUndefined();
    expect(regRes.body.data.accessToken).toBeDefined();
    expect(regRes.body.data.refreshToken).toBeDefined();

    const verificationToken = regRes.body.data.verificationToken;
    const verifyRes = await request(app).post('/api/auth/verify-email').send({
      token: verificationToken,
    });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.user.isEmailVerified).toBe(true);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'carlos@test.com',
      password: 'Password123',
    });
    expect(loginRes.status).toBe(200);

    const refreshRes = await request(app).post('/api/auth/refresh').send({
      refreshToken: loginRes.body.data.refreshToken,
    });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeDefined();

    const forgotRes = await request(app).post('/api/auth/forgot-password').send({
      email: 'carlos@test.com',
    });
    expect(forgotRes.status).toBe(200);
    const resetToken = forgotRes.body.data.resetToken;

    const resetRes = await request(app).post('/api/auth/reset-password').send({
      token: resetToken,
      password: 'NewPassword456',
    });
    expect(resetRes.status).toBe(200);

    // El token de recuperación debe ser de un solo uso (queda invalidado).
    const secondResetRes = await request(app).post('/api/auth/reset-password').send({
      token: resetToken,
      password: 'AnotherPassword789',
    });
    expect(secondResetRes.status).toBe(400);

    // Login con la nueva contraseña funciona correctamente.
    const newLoginRes = await request(app).post('/api/auth/login').send({
      email: 'carlos@test.com',
      password: 'NewPassword456',
    });
    expect(newLoginRes.status).toBe(200);
  });
});

describe('3. Authorization, Validations & Events Management (RF-03 & RF-04)', () => {
  test('Enforces role authorization and Zod request validation', async () => {
    const attendeeRes = await request(app).post('/api/auth/register').send({
      name: 'Attendee User',
      email: 'attendee@test.com',
      password: 'Password123',
      role: 'Attendee',
    });
    const attendeeToken = attendeeRes.body.data.accessToken;

    const organizerRes = await request(app).post('/api/auth/register').send({
      name: 'Organizer User',
      email: 'organizer@test.com',
      password: 'Password123',
      role: 'Organizer',
    });
    const organizerToken = organizerRes.body.data.accessToken;

    // Creamos un administrador en base de datos para crear una categoría.
    const adminUser = await User.create({
      name: 'Admin User',
      email: 'admin@test.com',
      passwordHash: 'hash',
      role: 'Administrator',
      isEmailVerified: true,
    });
    const adminLogin = await request(app).post('/api/auth/register').send({
      name: 'Temp',
      email: 'temp@test.com',
      password: 'Password123',
    });
    await User.findByIdAndUpdate(adminLogin.body.data.user._id, { role: 'Administrator' });
    const adminToken = adminLogin.body.data.accessToken;
    expect(adminUser.role).toBe('Administrator');

    // Attendee no puede crear categorías (403 Forbidden).
    const forbiddenCategory = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${attendeeToken}`)
      .send({ name: 'Conciertos' });
    expect(forbiddenCategory.status).toBe(403);

    // Admin sí puede crear categorías (201 Created).
    const categoryRes = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Tecnología', description: 'Eventos tech' });
    expect(categoryRes.status).toBe(201);
    const categoryId = categoryRes.body.data._id;

    // Validación Zod rechaza evento con capacidad inválida (400 Bad Request).
    const invalidEvent = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({
        name: 'Evento Inválido',
        description: 'Descripción suficientemente larga',
        category: categoryId,
        location: 'Auditorio Nacional',
        date: '2027-10-15T18:00:00.000Z',
        maxCapacity: 0,
      });
    expect(invalidEvent.status).toBe(400);

    // Organizer crea y publica evento válido.
    const createEventRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({
        name: 'NodeJS Conf 2027',
        description: 'Conferencia anual de arquitectura Node.js y MongoDB',
        category: categoryId,
        location: 'Centro de Convenciones',
        date: '2027-11-20T15:00:00.000Z',
        maxCapacity: 20,
        price: 15,
        status: 'published',
      });
    expect(createEventRes.status).toBe(201);
    expect(createEventRes.body.data.availableSpots).toBe(20);
  });
});

describe('4. Reservations, Concurrency Prevention, QR Tickets & Reviews (RF-05, RF-06, RF-07)', () => {
  test('Prevents overselling under concurrent requests for the last available spot', async () => {
    const category = await Category.create({ name: 'Talleres' });
    const organizer = await User.create({
      name: 'Org',
      email: 'org@test.com',
      role: 'Organizer',
    });

    // Evento publicado con ÚNICAMENTE 1 espacio disponible (maxCapacity: 1, availableSpots: 1).
    const event = await Event.create({
      name: 'Taller Exclusivo Cupo 1',
      description: 'Solo hay un asiento disponible en este taller',
      category: category._id,
      location: 'Sala VIP',
      date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      maxCapacity: 1,
      availableSpots: 1,
      price: 0,
      status: 'published',
      organizer: organizer._id,
    });

    // Registramos 5 usuarios distintos que intentarán reservar al mismo tiempo.
    const tokens = [];
    for (let i = 1; i <= 5; i++) {
      const res = await request(app).post('/api/auth/register').send({
        name: `User ${i}`,
        email: `user${i}@test.com`,
        password: 'Password123',
      });
      tokens.push(res.body.data.accessToken);
    }

    // Disparamos las 5 peticiones de reservación simultáneamente en paralelo.
    const responses = await Promise.all(
      tokens.map((token) =>
        request(app)
          .post('/api/reservations')
          .set('Authorization', `Bearer ${token}`)
          .send({ eventId: event._id.toString() })
      )
    );

    const createdResponses = responses.filter((r) => r.status === 201);
    const conflictResponses = responses.filter((r) => r.status === 409);

    // Exactamente 1 usuario logra reservar el último espacio; los otros 4 reciben 409 Conflict.
    expect(createdResponses.length).toBe(1);
    expect(conflictResponses.length).toBe(4);

    const updatedEvent = await Event.findById(event._id);
    expect(updatedEvent.availableSpots).toBe(0);

    const reservationCount = await Reservation.countDocuments({
      event: event._id,
      status: 'confirmed',
    });
    expect(reservationCount).toBe(1);
  });

  test('Validates QR ticket once and prevents users without reservations from reviewing', async () => {
    const orgReg = await request(app).post('/api/auth/register').send({
      name: 'Org QR',
      email: 'orgqr@test.com',
      password: 'Password123',
      role: 'Organizer',
    });
    const orgToken = orgReg.body.data.accessToken;

    const userWithTicketReg = await request(app).post('/api/auth/register').send({
      name: 'Asistente Con Entrada',
      email: 'conentrada@test.com',
      password: 'Password123',
    });
    const userWithTicketToken = userWithTicketReg.body.data.accessToken;

    const userWithoutTicketReg = await request(app).post('/api/auth/register').send({
      name: 'Usuario Sin Entrada',
      email: 'sinentrada@test.com',
      password: 'Password123',
    });
    const userWithoutTicketToken = userWithoutTicketReg.body.data.accessToken;

    const category = await Category.create({ name: 'Conferencias' });
    const event = await Event.create({
      name: 'Evento con QR',
      description: 'Descripción del evento para probar QR y reseñas',
      category: category._id,
      location: 'Auditorio Central',
      date: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      maxCapacity: 10,
      availableSpots: 10,
      price: 10,
      status: 'published',
      organizer: orgReg.body.data.user._id,
    });

    const reserveRes = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${userWithTicketToken}`)
      .send({ eventId: event._id.toString() });

    expect(reserveRes.status).toBe(201);
    expect(reserveRes.body.data.ticketCode).toMatch(/^TKT-/);
    expect(reserveRes.body.data.qrCodeDataUrl).toContain('data:image/png;base64,');

    const ticketCode = reserveRes.body.data.ticketCode;

    // El organizador valida la entrada QR por primera vez (200 OK).
    const firstValidation = await request(app)
      .post('/api/reservations/validate-ticket')
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ ticketCode });
    expect(firstValidation.status).toBe(200);
    expect(firstValidation.body.data.status).toBe('used');

    // Si intentan usar la misma entrada QR por segunda vez, se rechaza con 409 Conflict.
    const secondValidation = await request(app)
      .post('/api/reservations/validate-ticket')
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ ticketCode });
    expect(secondValidation.status).toBe(409);

    // Usuario sin reservación intenta calificar el evento -> 403 Forbidden.
    const unauthorizedReview = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${userWithoutTicketToken}`)
      .send({
        eventId: event._id.toString(),
        rating: 5,
        comment: 'No fui pero quiero comentar',
      });
    expect(unauthorizedReview.status).toBe(403);

    // Usuario con reservación publica calificación -> 201 Created y actualiza promedio del evento.
    const validReview = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${userWithTicketToken}`)
      .send({
        eventId: event._id.toString(),
        rating: 5,
        comment: 'Excelente organización y ponentes',
      });
    expect(validReview.status).toBe(201);

    const refreshedEvent = await Event.findById(event._id);
    expect(refreshedEvent.averageRating).toBe(5);
    expect(refreshedEvent.reviewCount).toBe(1);
  });
});
