const eventService = require('../services/eventService');

// Responde con la lista paginada y filtrada de eventos.
const list = async (req, res) => {
  const result = await eventService.listEvents(req.query, req.user);
  res.json({ data: result });
};

// Obtiene el detalle de un evento por su identificador.
const getById = async (req, res) => {
  const event = await eventService.getEventById(req.params.id, req.user);
  res.json({ data: event });
};

// Crea un nuevo evento y responde con estado 201.
const create = async (req, res) => {
  const event = await eventService.createEvent(req.body, req.user);
  res.status(201).json({ data: event });
};

// Actualiza un evento existente del organizador o administrador.
const update = async (req, res) => {
  const event = await eventService.updateEvent(req.params.id, req.body, req.user);
  res.json({ data: event });
};

// Publica un evento para que esté disponible para reservaciones.
const publish = async (req, res) => {
  const event = await eventService.publishEvent(req.params.id, req.user);
  res.json({ data: event });
};

// Cancela un evento existente.
const cancel = async (req, res) => {
  const event = await eventService.cancelEvent(req.params.id, req.user);
  res.json({ data: event });
};

module.exports = {
  list,
  getById,
  create,
  update,
  publish,
  cancel,
};
