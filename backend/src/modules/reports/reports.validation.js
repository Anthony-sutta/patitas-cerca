import { z } from 'zod';

const reportFields = {
  tipo: z.enum(['perdida', 'encontrada']),
  especie: z.string().trim().min(1).max(80),
  raza: z.string().trim().max(120).nullable().optional(),
  color: z.string().trim().max(80).nullable().optional(),
  tamano: z.string().trim().max(40).nullable().optional(),
  descripcion: z.string().trim().max(2000).optional().default(''),
  fecha: z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'Fecha no válida'),
  latitud: z.number().min(-90).max(90),
  longitud: z.number().min(-180).max(180),
  fotos: z.array(
    z.string()
      .max(600_000)
      .regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/, 'Cada foto debe ser una imagen válida')
  ).min(1, 'Adjunta al menos una foto del animal').max(3, 'Puedes adjuntar hasta 3 fotos')
};

export const reportSchema = z.object(reportFields).strict();

export const reportQuerySchema = z.object({
  tipo: z.enum(['perdida', 'encontrada']).optional(),
  especie: z.string().trim().min(1).max(80).optional(),
  estado: z.enum(['abierto', 'coincidencia', 'cerrado']).optional()
}).strict();

export const closeReportSchema = z.object({
  motivo: z.enum(['reencuentro', 'mascota encontrada', 'reporte invalido', 'duplicado'])
}).strict();

export const deactivateReportSchema = z.object({
  reason: z.string().trim().min(3).max(500)
}).strict();
