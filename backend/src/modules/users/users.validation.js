import { z } from 'zod';

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(7).max(30).optional()
}).strict().refine((value) => Object.keys(value).length > 0);

export const statusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED']),
  reason: z.string().trim().min(3).max(500)
}).strict();
