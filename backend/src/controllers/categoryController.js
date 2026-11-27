const categoryService = require('../services/categoryService');

// Responde con todas las categorías disponibles.
const list = async (req, res) => {
  const categories = await categoryService.listCategories();
  res.json({ data: categories });
};

// Obtiene una categoría por su identificador.
const getById = async (req, res) => {
  const category = await categoryService.getCategoryById(req.params.id);
  res.json({ data: category });
};

// Crea una nueva categoría y responde con estado 201.
const create = async (req, res) => {
  const category = await categoryService.createCategory(req.body);
  res.status(201).json({ data: category });
};

// Actualiza los datos de una categoría existente.
const update = async (req, res) => {
  const category = await categoryService.updateCategory(req.params.id, req.body);
  res.json({ data: category });
};

// Elimina una categoría existente.
const remove = async (req, res) => {
  const category = await categoryService.removeCategory(req.params.id);
  res.json({ data: category });
};

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
};
