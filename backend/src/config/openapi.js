// Especificación OpenAPI 3.0 de todos los módulos de EventHub API.
const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'EventHub REST API',
    version: '1.0.0',
    description: 'Plataforma Full Stack de gestión de eventos, reservaciones, entradas QR y reportes serverless.',
  },
  servers: [
    {
      url: 'http://localhost:3000',
      description: 'Local Development Server',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Verifica que la API esté activa',
        responses: { 200: { description: 'Estado OK' } },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Registra un usuario (Attendee u Organizer) y envía correo de verificación',
        responses: { 201: { description: 'Usuario registrado' }, 409: { description: 'Email ya registrado' } },
      },
    },
    '/api/auth/verify-email': {
      post: {
        tags: ['Auth'],
        summary: 'Verifica el correo electrónico mediante token',
        responses: { 200: { description: 'Correo verificado' }, 400: { description: 'Token inválido' } },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Inicia sesión con email y contraseña',
        responses: { 200: { description: 'Sesión iniciada' }, 401: { description: 'Credenciales inválidas' } },
      },
    },
    '/api/auth/google': {
      post: {
        tags: ['Auth'],
        summary: 'Inicia sesión o registra usuario mediante Google OAuth 2.0 idToken',
        responses: { 200: { description: 'Sesión iniciada con Google' } },
      },
    },
    '/api/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Renueva el access token usando un refresh token activo',
        responses: { 200: { description: 'Tokens renovados' } },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Cierra la sesión invalidando el refresh token',
        responses: { 204: { description: 'Sesión cerrada' } },
      },
    },
    '/api/auth/forgot-password': {
      post: {
        tags: ['Auth'],
        summary: 'Envía correo con token de un solo uso para recuperar contraseña',
        responses: { 200: { description: 'Correo enviado' } },
      },
    },
    '/api/auth/reset-password': {
      post: {
        tags: ['Auth'],
        summary: 'Restablece la contraseña validando el token de recuperación',
        responses: { 200: { description: 'Contraseña actualizada' } },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'Devuelve el perfil del usuario autenticado',
        responses: { 200: { description: 'Perfil del usuario' } },
      },
    },
    '/api/users': {
      get: {
        tags: ['Users (Admin)'],
        security: [{ bearerAuth: [] }],
        summary: 'Lista usuarios con paginación y filtros (Solo Administrator)',
        responses: { 200: { description: 'Lista de usuarios' } },
      },
    },
    '/api/users/{id}': {
      get: {
        tags: ['Users (Admin)'],
        security: [{ bearerAuth: [] }],
        summary: 'Obtiene un usuario por ID (Solo Administrator)',
        responses: { 200: { description: 'Detalle del usuario' } },
      },
      patch: {
        tags: ['Users (Admin)'],
        security: [{ bearerAuth: [] }],
        summary: 'Actualiza el rol o estado activo de un usuario (Solo Administrator)',
        responses: { 200: { description: 'Usuario actualizado' } },
      },
    },
    '/api/categories': {
      get: {
        tags: ['Categories'],
        summary: 'Lista todas las categorías de eventos',
        responses: { 200: { description: 'Lista de categorías' } },
      },
      post: {
        tags: ['Categories'],
        security: [{ bearerAuth: [] }],
        summary: 'Crea una nueva categoría (Solo Administrator)',
        responses: { 201: { description: 'Categoría creada' } },
      },
    },
    '/api/categories/{id}': {
      put: {
        tags: ['Categories'],
        security: [{ bearerAuth: [] }],
        summary: 'Actualiza una categoría (Solo Administrator)',
        responses: { 200: { description: 'Categoría actualizada' } },
      },
      delete: {
        tags: ['Categories'],
        security: [{ bearerAuth: [] }],
        summary: 'Elimina una categoría (Solo Administrator)',
        responses: { 200: { description: 'Categoría eliminada' } },
      },
    },
    '/api/events': {
      get: {
        tags: ['Events'],
        summary: 'Lista y filtra eventos con paginación',
        responses: { 200: { description: 'Lista paginada de eventos' } },
      },
      post: {
        tags: ['Events'],
        security: [{ bearerAuth: [] }],
        summary: 'Crea un nuevo evento (Organizer / Administrator)',
        responses: { 201: { description: 'Evento creado' } },
      },
    },
    '/api/events/{id}': {
      get: {
        tags: ['Events'],
        summary: 'Obtiene el detalle de un evento',
        responses: { 200: { description: 'Detalle del evento' } },
      },
      put: {
        tags: ['Events'],
        security: [{ bearerAuth: [] }],
        summary: 'Actualiza un evento propio (Organizer / Administrator)',
        responses: { 200: { description: 'Evento actualizado' } },
      },
    },
    '/api/events/{id}/publish': {
      patch: {
        tags: ['Events'],
        security: [{ bearerAuth: [] }],
        summary: 'Publica un evento',
        responses: { 200: { description: 'Evento publicado' } },
      },
    },
    '/api/events/{id}/cancel': {
      patch: {
        tags: ['Events'],
        security: [{ bearerAuth: [] }],
        summary: 'Cancela un evento',
        responses: { 200: { description: 'Evento cancelado' } },
      },
    },
    '/api/reservations': {
      post: {
        tags: ['Reservations & Tickets'],
        security: [{ bearerAuth: [] }],
        summary: 'Realiza una reservación atómica y genera su entrada digital con QR',
        responses: { 201: { description: 'Reservación confirmada' }, 409: { description: 'Sin cupo o duplicada' } },
      },
    },
    '/api/reservations/my': {
      get: {
        tags: ['Reservations & Tickets'],
        security: [{ bearerAuth: [] }],
        summary: 'Consulta las reservaciones y entradas QR del usuario autenticado',
        responses: { 200: { description: 'Mis reservaciones' } },
      },
    },
    '/api/reservations/manage': {
      get: {
        tags: ['Reservations & Tickets'],
        security: [{ bearerAuth: [] }],
        summary: 'Lista reservaciones de los eventos del organizador o todas para Admin',
        responses: { 200: { description: 'Lista de reservaciones' } },
      },
    },
    '/api/reservations/validate-ticket': {
      post: {
        tags: ['Reservations & Tickets'],
        security: [{ bearerAuth: [] }],
        summary: 'Valida y marca como utilizada una entrada QR (Organizer / Administrator)',
        responses: { 200: { description: 'Entrada validada' }, 409: { description: 'Entrada ya utilizada' } },
      },
    },
    '/api/reservations/{id}/cancel': {
      patch: {
        tags: ['Reservations & Tickets'],
        security: [{ bearerAuth: [] }],
        summary: 'Cancela una reservación confirmada y libera el cupo',
        responses: { 200: { description: 'Reservación cancelada' } },
      },
    },
    '/api/reviews': {
      get: {
        tags: ['Reviews'],
        summary: 'Consulta comentarios y calificaciones',
        responses: { 200: { description: 'Lista de comentarios' } },
      },
      post: {
        tags: ['Reviews'],
        security: [{ bearerAuth: [] }],
        summary: 'Publica una calificación verificando reservación previa',
        responses: { 201: { description: 'Comentario creado' }, 403: { description: 'Sin reservación en el evento' } },
      },
    },
    '/api/reviews/{id}/moderate': {
      patch: {
        tags: ['Reviews'],
        security: [{ bearerAuth: [] }],
        summary: 'Modera un comentario (Solo Administrator)',
        responses: { 200: { description: 'Comentario moderado' } },
      },
    },
    '/api/dashboard/organizer': {
      get: {
        tags: ['Dashboards'],
        security: [{ bearerAuth: [] }],
        summary: 'Obtiene métricas y estadísticas del organizador desde MongoDB',
        responses: { 200: { description: 'Estadísticas del organizador' } },
      },
    },
    '/api/dashboard/admin': {
      get: {
        tags: ['Dashboards'],
        security: [{ bearerAuth: [] }],
        summary: 'Obtiene estadísticas generales para el administrador',
        responses: { 200: { description: 'Estadísticas globales' } },
      },
    },
    '/api/storage/upload-url': {
      post: {
        tags: ['Cloud & Serverless'],
        security: [{ bearerAuth: [] }],
        summary: 'Genera una URL pre-firmada para subir archivos a Amazon S3',
        responses: { 200: { description: 'URL pre-firmada de S3' } },
      },
    },
    '/api/reports/events/{eventId}': {
      post: {
        tags: ['Cloud & Serverless'],
        security: [{ bearerAuth: [] }],
        summary: 'Invoca la función AWS Lambda vía API Gateway para generar reporte CSV en S3',
        responses: { 200: { description: 'Reporte generado y almacenado en S3' } },
      },
    },
  },
};

module.exports = openApiSpec;
