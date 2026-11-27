const mongoose = require('mongoose');
const Category = require('../models/Category');

// Escapa caracteres especiales de expresiones regulares para comparaciones exactas seguras.
const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Recupera todas las categorías ordenadas alfabéticamente por nombre.
const listCategories = () => {
  return Category.find().sort({ name: 1 });
};

// Busca una categoría por su ObjectId si el formato es válido.
const findById = (id) => {
  if (!mongoose.isValidObjectId(id)) return null;
  return Category.findById(id);
};

// Busca una categoría por su nombre exacto sin distinguir mayúsculas.
const findByName = (name) => {
  return Category.findOne({
    name: { $regex: `^${escapeRegex(name.trim())}$`, $options: 'i' },
  });
};

// Crea un nuevo documento Category en MongoDB.
const createCategory = (data) => {
  return Category.create(data);
};

// Actualiza una categoría existente por su ObjectId y devuelve el documento modificado.
const updateCategory = (id, changes) => {
  if (!mongoose.isValidObjectId(id)) return null;
  return Category.findByIdAndUpdate(id, changes, { new: true });
};

// Elimina una categoría por su ObjectId y devuelve el documento eliminado.
const removeCategory = (id) => {
  if (!mongoose.isValidObjectId(id)) return null;
  return Category.findByIdAndDelete(id);
};

module.exports = {
  listCategories,
  findById,
  findByName,
  createCategory,
  updateCategory,
  removeCategory,
};
