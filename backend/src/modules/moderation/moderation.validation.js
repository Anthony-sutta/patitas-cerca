import { z } from 'zod';
import { veterinarianReviewSchema } from '../veterinarians/veterinarians.validation.js';

export const vetReviewSchema = veterinarianReviewSchema;

export const logQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25)
}).strict();
