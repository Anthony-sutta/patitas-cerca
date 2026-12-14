import { z } from 'zod';

const productFields = {
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional().nullable(),
  price: z.number().positive().max(10000000),
  category: z.string().trim().min(2).max(80)
};

const photoUrls = z.array(z.string().url().max(2048)).max(8);

export const createProductSchema = z.object({
  ...productFields,
  photoUrls: photoUrls.optional().default([])
}).strict();

export const updateProductSchema = z.object({
  name: productFields.name.optional(),
  description: productFields.description,
  price: productFields.price.optional(),
  category: productFields.category.optional(),
  photoUrls: photoUrls.optional()
}).strict().refine((value) => Object.keys(value).length > 0, 'Envía al menos un campo');

export const productQuerySchema = z.object({
  category: z.string().trim().min(1).max(80).optional(),
  vetId: z.coerce.number().int().positive().optional()
}).strict();
