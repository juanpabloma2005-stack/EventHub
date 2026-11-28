const reservationService = require('../services/reservationService');

// Crea una reservación para el usuario autenticado y responde con estado 201 y su entrada digital.
const create = async (req, res) => {
  const reservation = await reservationService.createReservation(req.body, req.user);
  res.status(201).json({ data: reservation });
};

// Devuelve las reservaciones y entradas digitales del usuario autenticado.
const listMine = async (req, res) => {
  const result = await reservationService.listMyReservations(req.user, req.query);
  res.json({ data: result });
};

// Devuelve las reservaciones de los eventos de un organizador o todas para un administrador.
const listManage = async (req, res) => {
  const result = await reservationService.listOrganizerOrAdminReservations(req.user, req.query);
  res.json({ data: result });
};

// Obtiene el detalle de una reservación y su entrada digital por su identificador.
const getById = async (req, res) => {
  const reservation = await reservationService.getReservationById(req.params.id, req.user);
  res.json({ data: reservation });
};

// Cancela una reservación activa y libera el cupo en el evento.
const cancel = async (req, res) => {
  const reservation = await reservationService.cancelReservation(req.params.id, req.user);
  res.json({ data: reservation });
};

// Valida el código de una entrada digital (QR) y la marca como utilizada.
const validateTicket = async (req, res) => {
  const reservation = await reservationService.validateAndUseTicket(req.body, req.user);
  res.json({ data: reservation });
};

module.exports = {
  create,
  listMine,
  listManage,
  getById,
  cancel,
  validateTicket,
};
