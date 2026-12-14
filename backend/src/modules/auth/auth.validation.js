import { z } from 'zod';

const email = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
const password = z.string().min(8).max(72);

export const registerSchema = z.discriminatedUnion('role', [
  z.object({
    role: z.literal('CITIZEN'),
    name: z.string().trim().min(2).max(120),
    email,
    password,
    phone: z.string().trim().min(7).max(30)
  }).strict(),
  z.object({
    role: z.literal('VET'),
    name: z.string().trim().min(2).max(120),
    email,
    password,
    phone: z.string().trim().min(7).max(30),
    businessName: z.string().trim().min(2).max(160),
    address: z.string().trim().min(3).max(300),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional()
  }).strict().refine(
    (value) => (value.latitude === undefined) === (value.longitude === undefined),
    { message: 'Latitud y longitud deben enviarse juntas', path: ['latitude'] }
  )
]);

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(72)
}).strict();

export const googleAuthSchema = z.object({
  credential: z.string().min(20).max(8192),
  mode: z.enum(['login', 'register']),
  role: z.enum(['CITIZEN', 'VET']).optional(),
  name: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(7).max(30).optional(),
  businessName: z.string().trim().min(2).max(160).optional(),
  address: z.string().trim().min(3).max(300).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional()
}).strict().superRefine((value, context) => {
  if (value.mode === 'register') {
    if (!value.role) context.addIssue({ code: 'custom', path: ['role'], message: 'Selecciona un tipo de cuenta' });
    if (!value.phone) context.addIssue({ code: 'custom', path: ['phone'], message: 'El teléfono es obligatorio' });
    if (value.role === 'VET') {
      if (!value.businessName) context.addIssue({ code: 'custom', path: ['businessName'], message: 'El nombre de la veterinaria es obligatorio' });
      if (!value.address) context.addIssue({ code: 'custom', path: ['address'], message: 'La dirección es obligatoria' });
    }
  }
  if ((value.latitude === undefined) !== (value.longitude === undefined)) {
    context.addIssue({ code: 'custom', path: ['latitude'], message: 'Latitud y longitud deben enviarse juntas' });
  }
});
