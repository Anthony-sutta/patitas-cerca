import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import { matchNewReport } from '../matches/matches.service.js';

const TIPO_A_DB = { perdida: 'LOST', encontrada: 'FOUND' };
const ESTADO_A_DB = { abierto: 'OPEN', coincidencia: 'MATCHED', cerrado: 'CLOSED' };
const MOTIVO_A_DB = {
  reencuentro: 'REUNITED',
  'mascota encontrada': 'PET_FOUND',
  'reporte invalido': 'INVALID',
  duplicado: 'DUPLICATE'
};
const RETENTION_WINDOW_MS = 48 * 60 * 60 * 1000;

const invertir = (mapa) =>
  Object.fromEntries(Object.entries(mapa).map(([clave, valor]) => [valor, clave]));
const TIPO_A_API = invertir(TIPO_A_DB);
const ESTADO_A_API = invertir(ESTADO_A_DB);
const MOTIVO_A_API = invertir(MOTIVO_A_DB);
const include = { pet: { include: { photos: { select: { url: true } } } }, location: true };
const adminInclude = {
  ...include,
  creator: { select: { id: true, name: true, email: true } }
};
const roundForPrivacy = (coordinate) => Math.round(coordinate * 100) / 100;
const isModerator = (user) => ['MODERATOR', 'ADMIN'].includes(user.role);

const assertCanManage = (report, user) => {
  if (report.creatorId !== user.id && !isModerator(user)) {
    throw new AppError(403, 'Solo quien creó el reporte o un moderador puede modificarlo');
  }
};

const deleteReportRelations = async (transaction, reportId, { petId, locationId }) => {
  await transaction.match.deleteMany({
    where: { OR: [{ lostReportId: reportId }, { foundReportId: reportId }] }
  });
  await transaction.report.delete({ where: { id: reportId } });
  await transaction.pet.deleteMany({
    where: {
      id: petId,
      adoptionStatus: null,
      reports: { none: {} },
      requests: { none: {} },
      adoptionListingReports: { none: {} }
    }
  });
  await transaction.location.deleteMany({
    where: {
      id: locationId,
      reports: { none: {} },
      pets: { none: {} },
      vets: { none: {} }
    }
  });
};

const toApi = (report) => ({
  id: report.id,
  tipo: TIPO_A_API[report.type],
  especie: report.pet.species,
  raza: report.pet.breed,
  color: report.pet.color,
  tamano: report.pet.size,
  descripcion: report.description ?? '',
  fecha: report.eventDate.toISOString().slice(0, 10),
  latitud: roundForPrivacy(report.location.latitude),
  longitud: roundForPrivacy(report.location.longitude),
  estado: ESTADO_A_API[report.status],
  motivo_cierre: report.closeReason ? MOTIVO_A_API[report.closeReason] : null,
  activa: report.isActive,
  desactivado_en: report.deactivatedAt?.toISOString() ?? null,
  fotos: report.pet.photos.map((photo) => photo.url)
});

export const getAll = async ({ tipo, especie, estado } = {}) => {
  const where = { isActive: true };
  if (tipo) where.type = TIPO_A_DB[tipo];
  if (estado) where.status = ESTADO_A_DB[estado];
  if (especie) where.pet = { species: { equals: especie, mode: 'insensitive' } };

  const reports = await prisma.report.findMany({ where, include, orderBy: { id: 'asc' } });
  return reports.map(toApi);
};

export const getAdminAll = async () => {
  const reports = await prisma.report.findMany({
    include: adminInclude,
    orderBy: { id: 'asc' }
  });
  return reports.map((report) => ({
    ...toApi(report),
    creador: report.creator
  }));
};

export const getMine = async (userId) => {
  const reports = await prisma.report.findMany({
    where: { creatorId: userId },
    include,
    orderBy: { id: 'desc' }
  });
  return reports.map(toApi);
};

export const getById = async (id) => {
  const report = await prisma.report.findFirst({ where: { id, isActive: true }, include });
  return report ? toApi(report) : null;
};

export const create = async (data, user) => {
  return prisma.$transaction(async (transaction) => {
    const report = await transaction.report.create({
      data: {
        type: TIPO_A_DB[data.tipo],
        description: data.descripcion,
        eventDate: new Date(data.fecha),
        creator: { connect: { id: user.id } },
        pet: {
          create: {
            species: data.especie,
            breed: data.raza,
            color: data.color,
            size: data.tamano,
            photos: { create: data.fotos.map((url) => ({ url })) }
          }
        },
        location: {
          create: {
            latitude: roundForPrivacy(data.latitud),
            longitude: roundForPrivacy(data.longitud),
            precision: 'APPROXIMATE'
          }
        }
      },
      include
    });
    await matchNewReport(transaction, report);
    const updatedReport = await transaction.report.findUnique({ where: { id: report.id }, include });
    return toApi(updatedReport);
  });
};

export const update = async (id, data, user) => prisma.$transaction(async (transaction) => {
  const existing = await transaction.report.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'Reporte no encontrado');
  assertCanManage(existing, user);
  if (!existing.isActive) throw new AppError(409, 'El reporte fue desactivado por administración');
  if (existing.status === 'CLOSED') throw new AppError(409, 'Un reporte cerrado no puede editarse');

  const updated = await transaction.report.updateMany({
    where: {
      id,
      status: { not: 'CLOSED' },
      ...(isModerator(user) ? {} : { creatorId: user.id })
    },
    data: {
      type: TIPO_A_DB[data.tipo],
      description: data.descripcion,
      eventDate: new Date(data.fecha)
    }
  });
  if (updated.count !== 1) throw new AppError(409, 'El reporte cambió mientras se actualizaba');

  await transaction.pet.update({
    where: { id: existing.petId },
    data: {
      species: data.especie,
      breed: data.raza,
      color: data.color,
      size: data.tamano,
      photos: {
        deleteMany: {},
        create: data.fotos.map((url) => ({ url }))
      }
    }
  });
  await transaction.location.update({
    where: { id: existing.locationId },
    data: {
      latitude: roundForPrivacy(data.latitud),
      longitude: roundForPrivacy(data.longitud),
      precision: 'APPROXIMATE'
    }
  });
  const report = await transaction.report.findUnique({ where: { id }, include });
  return toApi(report);
});

export const close = async (id, motivo, user) => {
  return prisma.$transaction(async (transaction) => {
    const result = await transaction.report.updateMany({
      where: {
        id,
        status: { not: 'CLOSED' },
        ...(isModerator(user) ? {} : { creatorId: user.id })
      },
      data: {
        status: 'CLOSED',
        closeReason: MOTIVO_A_DB[motivo],
        closedAt: new Date(),
        closedById: user.id
      }
    });

    if (result.count !== 1) {
      const existing = await transaction.report.findUnique({
        where: { id },
        select: { id: true, creatorId: true, status: true }
      });
      if (!existing) throw new AppError(404, 'Reporte no encontrado');
      assertCanManage(existing, user);
      throw new AppError(409, 'El reporte ya se encuentra cerrado');
    }

    if (isModerator(user)) {
      await transaction.moderationLog.create({
        data: {
          moderatorId: user.id,
          entity: 'Report',
          entityId: id,
          action: 'CLOSE',
          reason: motivo
        }
      });
    }
    const report = await transaction.report.findUnique({ where: { id }, include });
    return toApi(report);
  });
};

export const deactivate = async (id, reason, admin) => prisma.$transaction(async (transaction) => {
  const now = new Date();
  const report = await transaction.report.findUnique({
    where: { id },
    select: { id: true, isActive: true }
  });
  if (!report) throw new AppError(404, 'Reporte no encontrado');
  if (!report.isActive) throw new AppError(409, 'El reporte ya está desactivado');

  const result = await transaction.report.updateMany({
    where: { id, isActive: true },
    data: { isActive: false, deactivatedAt: now }
  });
  if (result.count !== 1) throw new AppError(409, 'El reporte cambió mientras se desactivaba');

  await transaction.moderationLog.create({
    data: {
      moderatorId: admin.id,
      entity: 'Report',
      entityId: id,
      action: 'DEACTIVATE',
      reason
    }
  });

  const updated = await transaction.report.findUnique({ where: { id }, include: adminInclude });
  return { ...toApi(updated), creador: updated.creator };
});

export const reactivate = async (id, reason, admin) => prisma.$transaction(async (transaction) => {
  const now = new Date();
  const cutoff = new Date(now.getTime() - RETENTION_WINDOW_MS);
  const result = await transaction.report.updateMany({
    where: { id, isActive: false, deactivatedAt: { gt: cutoff } },
    data: { isActive: true, deactivatedAt: null }
  });

  if (result.count !== 1) {
    const report = await transaction.report.findUnique({
      where: { id },
      select: { id: true, isActive: true }
    });
    if (!report) throw new AppError(404, 'Reporte no encontrado');
    if (report.isActive) throw new AppError(409, 'El reporte ya está activo');
    throw new AppError(409, 'Venció el plazo de 48 horas para reactivar el reporte');
  }

  await transaction.moderationLog.create({
    data: {
      moderatorId: admin.id,
      entity: 'Report',
      entityId: id,
      action: 'REACTIVATE',
      reason
    }
  });
  const updated = await transaction.report.findUnique({ where: { id }, include: adminInclude });
  return { ...toApi(updated), creador: updated.creator };
});

export const purgeExpiredDeactivatedReports = async (now = new Date()) => {
  const cutoff = new Date(now.getTime() - RETENTION_WINDOW_MS);
  return prisma.$transaction(async (transaction) => {
    const expiredReports = await transaction.report.findMany({
      where: { isActive: false, deactivatedAt: { lte: cutoff } },
      select: { id: true }
    });
    let deletedCount = 0;

    for (const candidate of expiredReports) {
      await transaction.$queryRaw`
        SELECT "id" FROM "Report"
        WHERE "id" = ${candidate.id}
          AND "isActive" = FALSE
          AND "deactivatedAt" <= ${cutoff}
        FOR UPDATE
      `;
      const report = await transaction.report.findFirst({
        where: { id: candidate.id, isActive: false, deactivatedAt: { lte: cutoff } },
        select: { petId: true, locationId: true }
      });
      if (!report) continue;

      await deleteReportRelations(transaction, candidate.id, report);
      deletedCount += 1;
    }
    return deletedCount;
  });
};

export const remove = async (id, user) => prisma.$transaction(async (transaction) => {
  const existing = await transaction.report.findUnique({ where: { id } });
  if (!existing) throw new AppError(404, 'Reporte no encontrado');
  assertCanManage(existing, user);
  await deleteReportRelations(transaction, id, existing);
});
