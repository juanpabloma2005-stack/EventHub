const dashboardService = require('../services/dashboardService');

// Responde con las métricas y estadísticas del organizador autenticado.
const organizerDashboard = async (req, res) => {
  const targetOrganizerId = req.user.role === 'Administrator' && req.query.organizerId
    ? req.query.organizerId
    : req.user._id;

  const data = await dashboardService.getOrganizerDashboard(targetOrganizerId);
  res.json({ data });
};

// Responde con las estadísticas globales del panel administrativo.
const adminDashboard = async (req, res) => {
  const data = await dashboardService.getAdminDashboard();
  res.json({ data });
};

module.exports = {
  organizerDashboard,
  adminDashboard,
};
