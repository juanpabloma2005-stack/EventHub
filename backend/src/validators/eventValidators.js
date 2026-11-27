const { z } = require('zod');

// Esquema para validar la creación de un nuevo evento.
const createEventSchema = z.object({
  name: z.string().trim().min(3, 'Event name must have at least 3 characters'),
  description: z.string().trim().min(10, 'Description must have at least 10 characters'),
  category: z.string().trim().min(1, 'Category ID is required'),
  imageUrl: z.string().trim().optional().default(''),
  location: z.string().trim().min(2, 'Location is required'),
  date: z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Invalid event date format',
  }),
  maxCapacity: z.coerce.number().int().min(1, 'Max capacity must be at least 1'),
  price: z.coerce.number().min(0, 'Price cannot be negative').optional().default(0),
  status: z.enum(['draft', 'published']).optional().default('draft'),
});

// Esquema para validar la actualización de un evento existente.
const updateEventSchema = z.object({
  name: z.string().trim().min(3).optional(),
  description: z.string().trim().min(10).optional(),
  category: z.string().trim().min(1).optional(),
  imageUrl: z.string().trim().optional(),
  location: z.string().trim().min(2).optional(),
  date: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: 'Invalid event date format',
    })
    .optional(),
  maxCapacity: z.coerce.number().int().min(1).optional(),
  price: z.coerce.number().min(0).optional(),
  status: z.enum(['draft', 'published', 'cancelled']).optional(),
});

// Esquema para validar la solicitud de una URL pre-firmada de carga a S3.
const presignUploadSchema = z.object({
  fileName: z.string().trim().min(1, 'File name is required'),
  contentType: z.string().trim().min(1, 'Content type is required'),
  folder: z.enum(['events', 'reports']).optional().default('events'),
});

module.exports = {
  createEventSchema,
  updateEventSchema,
  presignUploadSchema,
};
