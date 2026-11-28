const reportService = require('../services/reportService');

// Genera el reporte de un evento invocando la función serverless a través de API Gateway.
const generateForEvent = async (req, res) => {
  const result = await reportService.generateEventReport(req.params.eventId, req.user);
  res.json({ data: result });
};

// Ejecuta la generación de reportes diarios y envío de recordatorios (invocado por EventBridge o Administrador).
const triggerDailyCron = async (req, res) => {
  const result = await reportService.runDailyScheduledSummary();
  res.json({ data: result });
};

module.exports = {
  generateForEvent,
  triggerDailyCron,
};
