const userRepository = require('../repositories/userRepository');
const createError = require('../utils/createError');

// Devuelve la lista paginada de usuarios para el panel administrativo.
const listUsers = async (query) => {
  return userRepository.listUsers(query);
};

// Obtiene un usuario por su identificador o lanza un error 404 si no existe.
const getUserById = async (userId) => {
  const user = await userRepository.findById(userId);
  if (!user) {
    throw createError(404, 'User not found');
  }
  return user;
};

// Actualiza el rol o estado activo de un usuario evitando que un administrador se autobloquee.
const updateUserByAdmin = async (userId, changes, currentAdminId = null) => {
  if (currentAdminId && currentAdminId.toString() === userId) {
    if (changes.role && changes.role !== 'Administrator') {
      throw createError(400, 'You cannot remove your own Administrator role');
    }
    if (changes.isActive === false) {
      throw createError(400, 'You cannot deactivate your own account');
    }
  }

  const user = await userRepository.updateUser(userId, changes);
  if (!user) {
    throw createError(404, 'User not found');
  }
  return user;
};

module.exports = {
  listUsers,
  getUserById,
  updateUserByAdmin,
};
