import { z } from 'zod';

export const matchQuerySchema = z.object({
  status: z.enum(['SUGGESTED', 'VALIDATED', 'DISCARDED']).optional()
}).strict();

export const matchReviewSchema = z.object({
  status: z.enum(['VALIDATED', 'DISCARDED']),
  reason: z.string().trim().min(3).max(500)
}).strict();
