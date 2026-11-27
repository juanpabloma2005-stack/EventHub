const categoryRepository = require('../repositories/categoryRepository');
const Event = require('../models/Event');
const createError = require('../utils/createError');

// Devuelve la lista completa de categorías disponibles.
const listCategories = async () => {
  return categoryRepository.listCategories();
};

// Obtiene una categoría por su identificador o lanza un error 404.
const getCategoryById = async (categoryId) => {
  const category = await categoryRepository.findById(categoryId);
  if (!category) {
    throw createError(404, 'Category not found');
  }
  return category;
};

// Valida que el nombre no esté duplicado y crea una nueva categoría.
const createCategory = async ({ name, description }) => {
  const existing = await categoryRepository.findByName(name);
  if (existing) {
    throw createError(409, 'Category name already exists');
  }
  return categoryRepository.createCategory({ name, description });
};

// Actualiza una categoría verificando que exista y que el nuevo nombre no esté duplicado.
const updateCategory = async (categoryId, changes) => {
  if (changes.name) {
    const existing = await categoryRepository.findByName(changes.name);
    if (existing && existing._id.toString() !== categoryId) {
      throw createError(409, 'Category name already exists');
    }
  }

  const category = await categoryRepository.updateCategory(categoryId, changes);
  if (!category) {
    throw createError(404, 'Category not found');
  }
  return category;
};

// Elimina una categoría solo si no tiene eventos asociados para preservar integridad referencial.
const removeCategory = async (categoryId) => {
  const associatedEvents = await Event.countDocuments({ category: categoryId });
  if (associatedEvents > 0) {
    throw createError(409, 'Cannot delete a category that has associated events');
  }

  const category = await categoryRepository.removeCategory(categoryId);
  if (!category) {
    throw createError(404, 'Category not found');
  }
  return category;
};

module.exports = {
  listCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  removeCategory,
};
