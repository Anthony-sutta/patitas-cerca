import { z } from 'zod';

export const petQuerySchema = z.object({
  species: z.string().trim().min(1).max(80).optional(),
  status: z.enum(['AVAILABLE', 'ADOPTED', 'WITHDRAWN']).optional()
}).strict();
