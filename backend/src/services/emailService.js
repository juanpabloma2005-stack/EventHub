const { SESClient, SendEmailCommand } = require('@aws-sdk/client-ses');

// Crea el cliente de Amazon SES usando la región configurada en variables de entorno.
const getSesClient = () => {
  return new SESClient({
    region: process.env.AWS_REGION || 'us-east-2',
  });
};

// Envía un correo electrónico mediante Amazon SES o lo registra en consola en entorno de pruebas/desarrollo sin credenciales.
const sendEmail = async ({ to, subject, html, text }) => {
  const fromEmail = process.env.AWS_SES_FROM_EMAIL;
  const hasAwsCredentials = Boolean(
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY &&
    fromEmail &&
    process.env.NODE_ENV !== 'test'
  );

  if (!hasAwsCredentials) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[Email Fallback] To: ${to} | Subject: ${subject}`);
      console.log(`[Email Content] ${text || html}`);
    }
    return { messageId: 'local-fallback-message-id', simulated: true };
  }

  const client = getSesClient();
  const command = new SendEmailCommand({
    Source: fromEmail,
    Destination: {
      ToAddresses: [to],
    },
    Message: {
      Subject: {
        Data: subject,
        Charset: 'UTF-8',
      },
      Body: {
        Html: {
          Data: html,
          Charset: 'UTF-8',
        },
        Text: {
          Data: text || subject,
          Charset: 'UTF-8',
        },
      },
    },
  });

  const response = await client.send(command);
  return { messageId: response.MessageId, simulated: false };
};

// Envía el correo con el enlace para verificar la cuenta del usuario.
const sendVerificationEmail = async (user, token) => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
  const verifyUrl = `${frontendUrl}/verify-email?token=${token}`;

  return sendEmail({
    to: user.email,
    subject: 'EventHub - Verifica tu correo electrónico',
    text: `Hola ${user.name}, verifica tu cuenta en EventHub visitando: ${verifyUrl}`,
    html: `
      <h2>Bienvenido a EventHub, ${user.name}</h2>
      <p>Para activar y verificar tu correo electrónico, haz clic en el siguiente enlace:</p>
      <p><a href="${verifyUrl}">${verifyUrl}</a></p>
      <p>Este enlace expirará en 24 horas.</p>
    `,
  });
};

// Envía el correo con el enlace de un solo uso para restablecer la contraseña.
const sendPasswordResetEmail = async (user, token) => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';
  const resetUrl = `${frontendUrl}/reset-password?token=${token}`;

  return sendEmail({
    to: user.email,
    subject: 'EventHub - Recuperación de contraseña',
    text: `Hola ${user.name}, restablece tu contraseña visitando: ${resetUrl}`,
    html: `
      <h2>Recuperación de contraseña - EventHub</h2>
      <p>Hola ${user.name}, recibimos una solicitud para restablecer tu contraseña.</p>
      <p>Haz clic en el siguiente enlace para crear una nueva contraseña:</p>
      <p><a href="${resetUrl}">${resetUrl}</a></p>
      <p>Este enlace es de un solo uso y expirará en 1 hora.</p>
    `,
  });
};

// Envía la confirmación de reservación junto con el código de entrada digital.
const sendReservationConfirmationEmail = async (user, event, reservation) => {
  return sendEmail({
    to: user.email,
    subject: `EventHub - Confirmación de reservación: ${event.name}`,
    text: `Hola ${user.name}, tu reservación para ${event.name} está confirmada. Código de entrada: ${reservation.ticketCode}`,
    html: `
      <h2>Reservación Confirmada - EventHub</h2>
      <p>Hola <strong>${user.name}</strong>, tu espacio para el evento <strong>${event.name}</strong> ha sido reservado con éxito.</p>
      <ul>
        <li><strong>Fecha:</strong> ${new Date(event.date).toLocaleString()}</li>
        <li><strong>Ubicación:</strong> ${event.location}</li>
        <li><strong>Código de entrada:</strong> ${reservation.ticketCode}</li>
      </ul>
      <p>Puedes consultar y presentar tu código QR desde la sección "Mis Entradas" en EventHub.</p>
    `,
  });
};

// Envía la notificación por correo cuando el usuario cancela una reservación.
const sendReservationCancellationEmail = async (user, event, reservation) => {
  return sendEmail({
    to: user.email,
    subject: `EventHub - Cancelación de reservación: ${event.name}`,
    text: `Hola ${user.name}, tu reservación (${reservation.ticketCode}) para ${event.name} ha sido cancelada.`,
    html: `
      <h2>Reservación Cancelada - EventHub</h2>
      <p>Hola <strong>${user.name}</strong>, confirmamos que tu reservación para el evento <strong>${event.name}</strong> con código <code>${reservation.ticketCode}</code> fue cancelada.</p>
    `,
  });
};

// Envía un recordatorio de evento próximo o resumen de reporte al usuario u organizador.
const sendEventReminderEmail = async (user, event) => {
  return sendEmail({
    to: user.email,
    subject: `EventHub - Recordatorio de evento próximo: ${event.name}`,
    text: `Hola ${user.name}, te recordamos que el evento ${event.name} se realizará el ${new Date(event.date).toLocaleString()} en ${event.location}.`,
    html: `
      <h2>Recordatorio de Evento Próximo - EventHub</h2>
      <p>Hola <strong>${user.name}</strong>, te recordamos que pronto se llevará a cabo el evento <strong>${event.name}</strong>.</p>
      <ul>
        <li><strong>Fecha:</strong> ${new Date(event.date).toLocaleString()}</li>
        <li><strong>Ubicación:</strong> ${event.location}</li>
      </ul>
    `,
  });
};

module.exports = {
  sendEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendReservationConfirmationEmail,
  sendReservationCancellationEmail,
  sendEventReminderEmail,
};
