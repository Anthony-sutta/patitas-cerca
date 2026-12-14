import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';

const MINIMUM_SCORE = 0.45;
const MAX_DISTANCE_KM = 50;
const MAX_DATE_GAP_DAYS = 30;
const EARTH_RADIUS_KM = 6371;

const normalize = (value) => value?.trim().toLocaleLowerCase('es') ?? '';
const daysBetween = (first, second) =>
  Math.abs(first.getTime() - second.getTime()) / (24 * 60 * 60 * 1000);

const distanceInKm = (first, second) => {
  const radians = (degrees) => degrees * Math.PI / 180;
  const latitudeDelta = radians(second.latitude - first.latitude);
  const longitudeDelta = radians(second.longitude - first.longitude);
  const value = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(radians(first.latitude))
    * Math.cos(radians(second.latitude))
    * Math.sin(longitudeDelta / 2) ** 2;
  const clampedValue = Math.min(1, Math.max(0, value));
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(clampedValue), Math.sqrt(1 - clampedValue));
};

export const calculateMatchScore = (lost, found) => {
  if (normalize(lost.pet.species) !== normalize(found.pet.species)) return 0;

  const dayGap = daysBetween(lost.eventDate, found.eventDate);
  const distance = distanceInKm(lost.location, found.location);
  let score = 0.4;
  if (normalize(lost.pet.breed) && normalize(lost.pet.breed) === normalize(found.pet.breed)) score += 0.2;
  if (normalize(lost.pet.color) && normalize(lost.pet.color) === normalize(found.pet.color)) score += 0.1;
  if (normalize(lost.pet.size) && normalize(lost.pet.size) === normalize(found.pet.size)) score += 0.1;
  if (dayGap <= MAX_DATE_GAP_DAYS) score += 0.1 * (1 - dayGap / (MAX_DATE_GAP_DAYS + 1));
  if (distance <= MAX_DISTANCE_KM) score += 0.1 * (1 - distance / MAX_DISTANCE_KM);
  return Math.round(score * 100) / 100;
};

const reportSummary = (report) => ({
  id: report.id,
  tipo: report.type === 'LOST' ? 'perdida' : 'encontrada',
  especie: report.pet.species,
  raza: report.pet.breed,
  color: report.pet.color,
  fecha: report.eventDate.toISOString().slice(0, 10),
  latitud: Math.round(report.location.latitude * 100) / 100,
  longitud: Math.round(report.location.longitude * 100) / 100
});

export const getStatus = () => ({
  success: true,
  message: 'Módulo Coincidencias entre reportes funcionando',
  data: null
});

export const matchNewReport = async (transaction, newReport) => {
  const oppositeType = newReport.type === 'LOST' ? 'FOUND' : 'LOST';
  const candidates = await transaction.report.findMany({
    where: {
      type: oppositeType,
      status: { in: ['OPEN', 'MATCHED'] },
      isActive: true
    },
    include: { pet: true, location: true }
  });

  const matches = candidates.flatMap((candidate) => {
    const lost = newReport.type === 'LOST' ? newReport : candidate;
    const found = newReport.type === 'FOUND' ? newReport : candidate;
    const score = calculateMatchScore(lost, found);
    if (score < MINIMUM_SCORE) return [];
    return [{ lostReportId: lost.id, foundReportId: found.id, score, candidate }];
  });

  if (!matches.length) return [];

  const created = await transaction.match.createMany({
    data: matches.map(({ lostReportId, foundReportId, score }) => ({
      lostReportId,
      foundReportId,
      score
    })),
    skipDuplicates: true
  });

  if (created.count === 0) return [];

  await transaction.report.updateMany({
    where: { id: newReport.id, status: 'OPEN' },
    data: { status: 'MATCHED' }
  });
  await transaction.report.updateMany({
    where: { id: { in: matches.map((match) => match.candidate.id) }, status: 'OPEN' },
    data: { status: 'MATCHED' }
  });

  const recipientIds = new Set([
    newReport.creatorId,
    ...matches.map(({ candidate }) => candidate.creatorId)
  ]);
  await transaction.notification.createMany({
    data: [...recipientIds].map((userId) => ({
      userId,
      message: 'Hay una posible coincidencia para un reporte de mascota. Revisa los detalles.'
    }))
  });

  return matches;
};

export const listForReport = async (reportId) => {
  const report = await prisma.report.findFirst({
    where: { id: reportId, isActive: true },
    select: { id: true }
  });
  if (!report) throw new AppError(404, 'Reporte no encontrado');

  const matches = await prisma.match.findMany({
    where: {
      OR: [{ lostReportId: reportId }, { foundReportId: reportId }],
      lostReport: { isActive: true },
      foundReport: { isActive: true }
    },
    include: {
      lostReport: { include: { pet: true, location: true } },
      foundReport: { include: { pet: true, location: true } }
    },
    orderBy: { score: 'desc' }
  });

  return matches.map((match) => ({
    id: match.id,
    puntaje: match.score,
    estado: match.status,
    perdida: reportSummary(match.lostReport),
    encontrada: reportSummary(match.foundReport),
    creada: match.createdAt
  }));
};

export const listAll = async ({ status } = {}) => {
  const matches = await prisma.match.findMany({
    where: {
      ...(status ? { status } : {}),
      lostReport: { isActive: true },
      foundReport: { isActive: true }
    },
    include: {
      lostReport: { include: { pet: true, location: true } },
      foundReport: { include: { pet: true, location: true } }
    },
    orderBy: { score: 'desc' },
    take: 100
  });
  return matches.map((match) => ({
    id: match.id,
    puntaje: match.score,
    estado: match.status,
    perdida: reportSummary(match.lostReport),
    encontrada: reportSummary(match.foundReport),
    creada: match.createdAt
  }));
};

export const getById = async (id) => {
  const match = await prisma.match.findUnique({
    where: { id },
    include: {
      lostReport: { include: { pet: true, location: true } },
      foundReport: { include: { pet: true, location: true } }
    }
  });
  if (!match) throw new AppError(404, 'Coincidencia no encontrada');
  if (!match.lostReport.isActive || !match.foundReport.isActive) {
    throw new AppError(404, 'Coincidencia no encontrada');
  }
  return {
    id: match.id,
    puntaje: match.score,
    estado: match.status,
    perdida: reportSummary(match.lostReport),
    encontrada: reportSummary(match.foundReport),
    creada: match.createdAt
  };
};

export const reviewMatch = async (id, status, reason, moderator) => prisma.$transaction(async (transaction) => {
  const updated = await transaction.match.updateMany({
    where: { id, status: 'SUGGESTED' },
    data: { status, validatedById: moderator.id }
  });
  if (!updated.count) {
    const match = await transaction.match.findUnique({ where: { id }, select: { id: true } });
    if (!match) throw new AppError(404, 'Coincidencia no encontrada');
    throw new AppError(409, 'La coincidencia ya fue revisada');
  }
  await transaction.moderationLog.create({
    data: {
      moderatorId: moderator.id,
      entity: 'Match',
      entityId: id,
      action: status,
      reason
    }
  });
  const match = await transaction.match.findUnique({
    where: { id },
    include: {
      lostReport: { include: { pet: true, location: true } },
      foundReport: { include: { pet: true, location: true } }
    }
  });
  return {
    id: match.id,
    puntaje: match.score,
    estado: match.status,
    perdida: reportSummary(match.lostReport),
    encontrada: reportSummary(match.foundReport),
    creada: match.createdAt
  };
});
