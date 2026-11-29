const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const requestId = require('./middlewares/requestId');
const logger = require('./middlewares/logger');
const { apiLimiter } = require('./middlewares/rateLimiter');
const errorHandler = require('./middlewares/errorHandler');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const eventRoutes = require('./routes/eventRoutes');
const storageRoutes = require('./routes/storageRoutes');
const reservationRoutes = require('./routes/reservationRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const reportRoutes = require('./routes/reportRoutes');
const openApiSpec = require('./config/openapi');

const app = express();

// Configura cabeceras HTTP de seguridad.
app.use(helmet());

// Permite peticiones desde el origen del frontend configurado.
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3001',
  credentials: true,
}));

// Habilita el parseo automático de cuerpos JSON a objetos javaScript.
app.use(express.json());

// Asigna un identificador único a cada petición y registra la actividad.
app.use(requestId);
app.use(logger);

// Aplica límite de peticiones en entornos distintos a pruebas.
if (process.env.NODE_ENV !== 'test') {
  app.use('/api', apiLimiter);
}

// Expone una página JSON simple con información básica del servicio.
app.get('/', (req, res) => {
  res.json({
    name: 'EventHub API',
    message: 'Welcome to EventHub REST API',
    requestId: req.requestId,
  });
});

// Endpoint de verificación rápida para comprobar que la API responde.
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    requestId: req.requestId,
  });
});

// Expone la especificación OpenAPI 3.0 en formato JSON y la interfaz interactiva con Scalar.
app.get('/api/openapi.json', (req, res) => {
  res.json(openApiSpec);
});

app.get('/api/docs', (req, res) => {
  res.setHeader('Content-Security-Policy', "default-src * 'unsafe-inline' 'unsafe-eval' data: blob:;");
  res.send(`<!doctype html>
<html>
  <head>
    <title>EventHub API Documentation</title>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
  </head>
  <body>
    <script id="api-reference" data-url="/api/openapi.json"></script>
    <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script>
  </body>
</html>`);
});

// Monta las rutas de autenticación, usuarios, categorías, eventos y almacenamiento S3.
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/storage', storageRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportRoutes);

// Respuesta por defecto para cualquier ruta no registrada.
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    requestId: req.requestId,
  });
});

// Manejador centralizado de errores.
app.use(errorHandler);

module.exports = app;
