import { z } from 'zod';

const petFields = {
  name: z.string().trim().min(1).max(120).optional().nullable(),
  species: z.string().trim().min(1).max(80),
  breed: z.string().trim().max(120).optional().nullable(),
  color: z.string().trim().max(80).optional().nullable(),
  size: z.string().trim().max(40).optional().nullable(),
  marks: z.string().trim().max(500).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional()
};

const pairedCoordinates = (value) =>
  (value.latitude === undefined) === (value.longitude === undefined);

export const createPetSchema = z.object(petFields).strict().refine(pairedCoordinates, {
  message: 'Latitud y longitud deben enviarse juntas',
  path: ['latitude']
});

export const updatePetSchema = z.object({
  name: petFields.name,
  species: petFields.species.optional(),
  breed: petFields.breed,
  color: petFields.color,
  size: petFields.size,
  marks: petFields.marks,
  description: petFields.description,
  latitude: petFields.latitude,
  longitude: petFields.longitude
}).strict()
  .refine((value) => Object.keys(value).length > 0, 'Envía al menos un campo')
  .refine(pairedCoordinates, {
    message: 'Latitud y longitud deben enviarse juntas',
    path: ['latitude']
  });

export const adoptionRequestSchema = z.object({
  note: z.string().trim().max(1000).optional().nullable()
}).strict();

export const requestDecisionSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT'])
}).strict();

export const adminWithdrawListingSchema = z.object({
  reason: z.string().trim().min(3).max(500)
}).strict();

export const adminReactivateListingSchema = z.object({
  reason: z.string().trim().min(3).max(500)
}).strict();

export const reportFalseListingSchema = z.object({
  details: z.string().trim().min(10).max(500)
}).strict();

export const reviewListingReportSchema = z.object({
  decision: z.enum(['BLOCK', 'DISMISS']),
  reason: z.string().trim().min(3).max(500)
}).strict();

export const adoptionQuerySchema = z.object({
  species: z.string().trim().min(1).max(80).optional()
}).strict();
