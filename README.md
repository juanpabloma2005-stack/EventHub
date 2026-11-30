# EventHub – Plataforma Full Stack de Gestión de Eventos y Reservaciones

Proyecto Final desarrollado con **Node.js + Express.js + MongoDB (Mongoose)** en el backend, **Nuxt / Vue 3** en el frontend e integraciones Cloud en **AWS (Lambda, API Gateway, S3, EventBridge Scheduler y SES)**.

---

## 1. Arquitectura General

El sistema está dividido en tres bloques independientes:

1. **`backend/` (API REST en Express 5 + MongoDB)**:
   - Arquitectura modular en capas: `routes` → `middlewares` → `controllers` → `services` → `repositories` → `models`.
   - Manejo centralizado de errores mediante la función pura [`createError.js`](backend/src/utils/createError.js) y el middleware [`errorHandler.js`](backend/src/middlewares/errorHandler.js) (sin clases innecesarias).
   - Validación de esquemas con **Zod** ([`validate.js`](backend/src/middlewares/validate.js)).
   - Control de concurrencia y atomicidad en reservaciones mediante operaciones atómicas `findOneAndUpdate` + `$inc` en MongoDB.
   - Documentación interactiva **OpenAPI 3.0 + Scalar** disponible en `GET /api/docs` y `GET /api/openapi.json`.

2. **`frontend/` (Aplicación cliente en Nuxt / Vue 3)**:
   - Consume la API REST mediante HTTP usando el composable [`useAuth.js`](frontend/app/composables/useAuth.js) con renovación automática de `accessToken` mediante `refreshToken`.
   - Vistas adaptadas por rol (`Attendee`, `Organizer`, `Administrator`).

3. **`serverless/` (Funciones AWS Lambda)**:
   - [`reportGeneratorLambda/index.mjs`](serverless/reportGeneratorLambda/index.mjs): Expuesta por **Amazon API Gateway** (RC-01 y RC-02). Recibe los datos del evento, genera un documento CSV con estadísticas y reservaciones, lo almacena en **Amazon S3** (RC-03) y devuelve una URL pre-firmada de descarga.
   - [`dailyCronLambda/index.mjs`](serverless/dailyCronLambda/index.mjs): Ejecutada automáticamente todos los días a las 11:00 PM por **Amazon EventBridge Scheduler** (RC-04). Consulta eventos y reservaciones, genera el reporte diario en **Amazon S3** y notifica vía **Amazon SES** (RF-10).

---

## 2. Diagrama de Componentes

```mermaid
flowchart LR
  subgraph Client["Frontend (Nuxt / Vue 3)"]
    UI["Páginas & Componentes"]
    AuthComp["Composable useAuth"]
  end

  subgraph Backend["Backend API (Node.js + Express)"]
    MW["Middlewares (Auth, Zod, RateLimit, Helmet, CORS)"]
    Ctrl["Controllers"]
    Svc["Services"]
    Repo["Repositories (Mongoose)"]
  end

  subgraph DB["Base de Datos"]
    Mongo[("MongoDB / Atlas")]
  end

  subgraph AWS["Infraestructura Cloud AWS"]
    APIGW["Amazon API Gateway"]
    LambdaReport["AWS Lambda (Report Generator)"]
    EventBridge["EventBridge Scheduler (11:00 PM Cron)"]
    LambdaCron["AWS Lambda (Daily Cron Report)"]
    S3[("Amazon S3 Bucket")]
    SES["Amazon SES (Emails)"]
  end

  UI --> AuthComp
  AuthComp -->|HTTP / JSON + JWT| MW
  MW --> Ctrl --> Svc --> Repo --> Mongo
  Svc -->|Presigned URLs| S3
  Svc -->|Notificaciones Email| SES
  Svc -->|POST Report Data| APIGW --> LambdaReport
  LambdaReport -->|Guarda CSV| S3
  EventBridge -->|Trigger 11:00 PM| LambdaCron
  LambdaCron -->|Consulta Eventos/Reservas| Mongo
  LambdaCron -->|Guarda Reporte Diario| S3
  LambdaCron -->|Envía Resumen Diario| SES
```

---

## 3. Diagrama de Base de Datos (MongoDB)

```mermaid
erDiagram
  USER ||--o{ EVENT : "organiza (organizer)"
  CATEGORY ||--o{ EVENT : "clasifica (category)"
  USER ||--o{ RESERVATION : "reserva (attendee)"
  EVENT ||--o{ RESERVATION : "tiene (event)"
  USER ||--o{ REVIEW : "escribe (author)"
  EVENT ||--o{ REVIEW : "recibe (event)"

  USER {
    ObjectId _id
    string name
    string email
    string passwordHash
    string googleId
    string role "Administrator | Organizer | Attendee"
    boolean isActive
    boolean isEmailVerified
    string emailVerificationTokenHash
    date emailVerificationExpires
    string passwordResetTokenHash
    date passwordResetExpires
    array refreshTokenHashes
  }

  CATEGORY {
    ObjectId _id
    string name
    string description
  }

  EVENT {
    ObjectId _id
    string name
    string description
    ObjectId category
    string imageUrl
    string location
    date date
    number maxCapacity
    number availableSpots
    number price
    string status "draft | published | cancelled"
    ObjectId organizer
    number averageRating
    number reviewCount
  }

  RESERVATION {
    ObjectId _id
    ObjectId event
    ObjectId attendee
    string status "confirmed | cancelled | used"
    string ticketCode
    string qrCodeDataUrl
    date usedAt
    date cancelledAt
  }

  REVIEW {
    ObjectId _id
    ObjectId event
    ObjectId attendee
    number rating "1..5"
    string comment
    boolean isModerated
  }
```

---

## 4. Instrucciones de Instalación y Ejecución Local

### 4.1 Backend
```bash
cd backend
npm install
cp .env.example .env
# Configura MONGODB_URI y tus variables en .env
npm run dev
```
- El backend iniciará en `http://localhost:3000`.
- La documentación interactiva **Scalar / OpenAPI** estará en `http://localhost:3000/api/docs`.

### 4.2 Ejecución de Pruebas Automatizadas (Jest + Supertest)
```bash
cd backend
npm test
```

### 4.3 Frontend
```bash
cd frontend
npm install
npm run dev
```
- El frontend iniciará en `http://localhost:3001`.

---

## 5. Variables de Entorno Requeridas (`backend/.env`)

| Variable | Descripción |
| :--- | :--- |
| `PORT` | Puerto del servidor Express (ej. `3000`) |
| `NODE_ENV` | Entorno (`development`, `test`, `production`) |
| `MONGODB_URI` | Cadena de conexión a MongoDB o MongoDB Atlas |
| `FRONTEND_URL` | URL del frontend para CORS y enlaces de correo (ej. `http://localhost:3001`) |
| `JWT_ACCESS_SECRET` | Clave secreta para firmar Access Tokens |
| `JWT_REFRESH_SECRET` | Clave secreta para firmar Refresh Tokens |
| `GOOGLE_CLIENT_ID` | Client ID de Google Cloud Console para OAuth 2.0 |
| `AWS_REGION` | Región de AWS (ej. `us-east-1`) |
| `AWS_ACCESS_KEY_ID` | Access Key de IAM con permisos para S3 y SES |
| `AWS_SECRET_ACCESS_KEY` | Secret Access Key de IAM |
| `AWS_S3_BUCKET` | Nombre del bucket de Amazon S3 para imágenes y reportes |
| `AWS_SES_FROM_EMAIL` | Correo verificado en Amazon SES para envío de notificaciones |
| `AWS_REPORT_API_GATEWAY_URL` | URL del endpoint POST en Amazon API Gateway que invoca `reportGeneratorLambda` |
