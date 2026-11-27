const { z } = require('zod');

// Esquema para validar la creación de una categoría.
const createCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name must have at least 2 characters'),
  description: z.string().trim().optional().default(''),
});

// Esquema para validar la actualización de una categoría.
const updateCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name must have at least 2 characters').optional(),
  description: z.string().trim().optional(),
});

module.exports = {
  createCategorySchema,
  updateCategorySchema,
};
