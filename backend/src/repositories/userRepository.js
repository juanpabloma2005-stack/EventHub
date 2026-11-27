const mongoose = require('mongoose');
const User = require('../models/User');

// Escapa caracteres especiales de expresiones regulares para búsquedas seguras.
const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Busca un usuario por su ObjectId si el formato es válido.
const findById = (id) => {
  if (!mongoose.isValidObjectId(id)) return null;
  return User.findById(id);
};

// Busca un usuario por su correo electrónico en minúsculas.
const findByEmail = (email) => {
  return User.findOne({ email: email.toLowerCase().trim() });
};

// Busca un usuario por su identificador de Google OAuth.
const findByGoogleId = (googleId) => {
  return User.findOne({ googleId });
};

// Busca un usuario cuyo token de verificación de correo coincida y no haya expirado.
const findByVerificationToken = (tokenHash) => {
  return User.findOne({
    emailVerificationTokenHash: tokenHash,
    emailVerificationExpires: { $gt: new Date() },
  });
};

// Busca un usuario cuyo token de recuperación coincida y no haya expirado.
const findByPasswordResetToken = (tokenHash) => {
  return User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpires: { $gt: new Date() },
  });
};

// Crea un nuevo documento User en MongoDB.
const createUser = (data) => {
  return User.create(data);
};

// Actualiza un usuario por su ObjectId y devuelve el documento modificado.
const updateUser = (id, changes) => {
  if (!mongoose.isValidObjectId(id)) return null;
  return User.findByIdAndUpdate(id, changes, { new: true });
};

// Lista usuarios con filtros opcionales y paginación.
const listUsers = async ({ role, search, page = 1, limit = 10 } = {}) => {
  const filter = {};

  if (role) {
    filter.role = role;
  }

  if (search) {
    const safeSearch = escapeRegex(search);
    filter.$or = [
      { name: { $regex: safeSearch, $options: 'i' } },
      { email: { $regex: safeSearch, $options: 'i' } },
    ];
  }

  const skip = (Number(page) - 1) * Number(limit);

  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
    User.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page: Number(page),
    limit: Number(limit),
    totalPages: Math.ceil(total / Number(limit)) || 1,
  };
};

module.exports = {
  findById,
  findByEmail,
  findByGoogleId,
  findByVerificationToken,
  findByPasswordResetToken,
  createUser,
  updateUser,
  listUsers,
};
