const userService = require('../services/userService');

// Responde con la lista paginada de usuarios registrados.
const list = async (req, res) => {
  const result = await userService.listUsers(req.query);
  res.json({ data: result });
};

// Obtiene un usuario por su identificador.
const getById = async (req, res) => {
  const user = await userService.getUserById(req.params.id);
  res.json({ data: user });
};

// Actualiza el rol o estado de un usuario por parte de un administrador.
const updateByAdmin = async (req, res) => {
  const user = await userService.updateUserByAdmin(req.params.id, req.body, req.user._id);
  res.json({ data: user });
};

module.exports = {
  list,
  getById,
  updateByAdmin,
};
