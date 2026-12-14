import { z } from 'zod';

export const veterinarianQuerySchema = z.object({
  search: z.string().trim().min(1).max(120).optional()
}).strict();

export const veterinarianReviewSchema = z.object({
  decision: z.enum(['VERIFY', 'SUSPEND']),
  reason: z.string().trim().min(3).max(500).optional()
}).strict().refine(
  (value) => value.decision !== 'SUSPEND' || Boolean(value.reason),
  { message: 'La suspensión requiere un motivo', path: ['reason'] }
);

export const updateVeterinarianSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  businessName: z.string().trim().min(2).max(160).optional(),
  address: z.string().trim().min(3).max(300).optional(),
  phone: z.string().trim().min(7).max(30).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional()
}).strict()
  .refine((value) => Object.keys(value).length > 0, 'Envía al menos un campo')
  .refine(
    (value) => (value.latitude === undefined) === (value.longitude === undefined),
    { message: 'Latitud y longitud deben enviarse juntas', path: ['latitude'] }
  );
