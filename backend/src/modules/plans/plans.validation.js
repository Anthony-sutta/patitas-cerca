import { z } from 'zod';

export const planSelectionSchema = z.object({
  monthlyLimit: z.number().int().min(11).max(10000),
  voucherUrl: z.string().url().max(2048)
}).strict();

export const cancelPlanSchema = z.object({
  reason: z.string().trim().min(3).max(500)
}).strict();
