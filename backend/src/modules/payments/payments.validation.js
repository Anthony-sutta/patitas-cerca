import { z } from 'zod';

export const planPaymentSchema = z.object({
  monthlyLimit: z.number().int().min(11).max(10000),
  voucherUrl: z.string().url().max(2048)
}).strict();

export const promotionPaymentSchema = z.object({
  productId: z.number().int().positive(),
  durationDays: z.number().int().min(1).max(30),
  voucherUrl: z.string().url().max(2048)
}).strict();

export const paymentReviewSchema = z.object({
  decision: z.enum(['CONFIRM', 'REJECT']),
  reason: z.string().trim().min(3).max(500).optional()
}).strict().refine(
  (value) => value.decision !== 'REJECT' || Boolean(value.reason),
  { message: 'El rechazo requiere un motivo', path: ['reason'] }
);
