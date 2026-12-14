import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';

const RETENTION_WINDOW_MS = 48 * 60 * 60 * 1000;
const roundForPrivacy = (coordinate) => Math.round(coordinate * 100) / 100;
const isModerator = (user) => ['MODERATOR', 'ADMIN'].includes(user.role);
const assertHasPhone = (user) => {
  if (!user.phone?.trim()) {
    throw new AppError(400, 'Completa tu teléfono en Mi cuenta antes de publicar o solicitar una adopción');
  }
};

const listingSelect = {
  id: true,
  name: true,
  species: true,
  breed: true,
  color: true,
  size: true,
  marks: true,
  description: true,
  adoptionStatus: true,
  createdAt: true,
  location: { select: { latitude: true, longitude: true, precision: true } }
};

const adminListingSelect = {
  ...listingSelect,
  moderationBlockedAt: true,
  publisher: { select: { id: true, name: true, email: true } }
};

const adoptionReportSelect = {
  id: true,
  details: true,
  status: true,
  createdAt: true,
  reporter: { select: { id: true, name: true } },
  pet: {
    select: {
      id: true,
      name: true,
      species: true,
      description: true,
      adoptionStatus: true,
      publisher: { select: { id: true, name: true, email: true } }
    }
  }
};

const listingToApi = (pet) => {
  if (!pet) throw new AppError(404, 'Publicación de adopción no encontrada');
  return {
    ...pet,
    location: pet.location ? {
      latitude: roundForPrivacy(pet.location.latitude),
      longitude: roundForPrivacy(pet.location.longitude),
      precision: 'APPROXIMATE'
    } : null
  };
};

const requestToApi = (request) => ({
  id: request.id,
  note: request.note,
  status: request.status,
  createdAt: request.createdAt,
  applicant: { phone: request.applicant.phone },
  pet: request.pet ? {
    id: request.pet.id,
    name: request.pet.name,
    species: request.pet.species,
    breed: request.pet.breed,
    publisher: request.status === 'APPROVED' && request.pet.publisher
      ? { phone: request.pet.publisher.phone }
      : null
  } : null
});

const getPetOrThrow = async (petId) => {
  const pet = await prisma.pet.findUnique({
    where: { id: petId },
    select: { ...listingSelect, publisherId: true }
  });
  if (!pet) throw new AppError(404, 'Publicación de adopción no encontrada');
  return pet;
};

const assertListingOwner = (pet, user) => {
  if (pet.publisherId !== user.id && !isModerator(user)) {
    throw new AppError(403, 'Solo quien publicó la mascota o un moderador puede gestionarla');
  }
};

export const listAvailable = async ({ species } = {}) => {
  const pets = await prisma.pet.findMany({
    where: {
      adoptionStatus: 'AVAILABLE',
      ...(species ? { species: { equals: species, mode: 'insensitive' } } : {})
    },
    select: listingSelect,
    orderBy: { createdAt: 'desc' }
  });
  return pets.map(listingToApi);
};

export const listMine = async (userId) => {
  const pets = await prisma.pet.findMany({
    where: { publisherId: userId, adoptionStatus: { not: null } },
    select: listingSelect,
    orderBy: { createdAt: 'desc' }
  });
  return pets.map(listingToApi);
};

export const listAllForAdmin = async () => {
  const pets = await prisma.pet.findMany({
    where: { adoptionStatus: { not: null } },
    select: adminListingSelect,
    orderBy: { createdAt: 'desc' }
  });
  return pets.map(listingToApi);
};

export const adminWithdrawListing = async (petId, reason, moderator) =>
  prisma.$transaction(async (transaction) => {
    const pet = await transaction.pet.findUnique({
      where: { id: petId },
      select: { id: true, adoptionStatus: true }
    });
    if (!pet || pet.adoptionStatus === null) {
      throw new AppError(404, 'Publicación de adopción no encontrada');
    }

    const withdrawn = await transaction.pet.updateMany({
      where: { id: petId, adoptionStatus: 'AVAILABLE' },
      data: { adoptionStatus: 'WITHDRAWN' }
    });
    if (withdrawn.count === 0) {
      throw new AppError(409, 'Solo se pueden retirar publicaciones disponibles');
    }

    const updated = await transaction.pet.findUnique({
      where: { id: petId },
      select: adminListingSelect
    });
    await transaction.moderationLog.create({
      data: {
        moderatorId: moderator.id,
        entity: 'Adoption',
        entityId: petId,
        action: 'ADMIN_WITHDRAW',
        reason
      }
    });
    return listingToApi(updated);
  });

export const reportFalseListing = async (petId, details, reporter) => {
  try {
    return await prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT "id" FROM "Pet" WHERE "id" = ${petId} FOR UPDATE`;
      const pet = await transaction.pet.findUnique({
        where: { id: petId },
        select: { id: true, publisherId: true, adoptionStatus: true }
      });
      if (!pet || pet.adoptionStatus === null) {
        throw new AppError(404, 'Publicación de adopción no encontrada');
      }
      if (pet.publisherId === reporter.id) {
        throw new AppError(403, 'No puedes reportar tu propia publicación');
      }
      if (!['AVAILABLE', 'REVIEW_PENDING'].includes(pet.adoptionStatus)) {
        throw new AppError(409, 'Solo se pueden reportar publicaciones disponibles');
      }

      const existing = await transaction.adoptionListingReport.findUnique({
        where: { petId_reporterId: { petId, reporterId: reporter.id } },
        select: { id: true }
      });
      if (existing) throw new AppError(409, 'Ya reportaste esta publicación');

      if (pet.adoptionStatus === 'AVAILABLE') {
        const hidden = await transaction.pet.updateMany({
          where: { id: petId, adoptionStatus: 'AVAILABLE' },
          data: { adoptionStatus: 'REVIEW_PENDING' }
        });
        if (hidden.count !== 1) {
          throw new AppError(409, 'La publicación cambió mientras se enviaba el reporte');
        }
      }

      return transaction.adoptionListingReport.create({
        data: { petId, reporterId: reporter.id, details },
        select: { id: true, details: true, status: true, createdAt: true }
      });
    });
  } catch (error) {
    if (error.code === 'P2002') throw new AppError(409, 'Ya reportaste esta publicación');
    throw error;
  }
};

export const listPendingListingReports = async () => prisma.adoptionListingReport.findMany({
  where: { status: 'PENDING' },
  select: adoptionReportSelect,
  orderBy: { createdAt: 'asc' }
});

export const reviewListingReport = async (reportId, { decision, reason }, moderator) =>
  prisma.$transaction(async (transaction) => {
    const report = await transaction.adoptionListingReport.findUnique({
      where: { id: reportId },
      select: { id: true, petId: true, status: true }
    });
    if (!report) throw new AppError(404, 'Denuncia de publicación no encontrada');

    await transaction.$queryRaw`SELECT "id" FROM "Pet" WHERE "id" = ${report.petId} FOR UPDATE`;
    const currentReport = await transaction.adoptionListingReport.findUnique({
      where: { id: reportId },
      select: { id: true, petId: true, status: true }
    });
    if (!currentReport || currentReport.status !== 'PENDING') {
      throw new AppError(409, 'La denuncia ya fue revisada');
    }

    const now = new Date();
    const resolved = await transaction.adoptionListingReport.updateMany({
      where: { id: reportId, status: 'PENDING' },
      data: {
        status: decision === 'BLOCK' ? 'CONFIRMED' : 'DISMISSED',
        reviewerId: moderator.id,
        reviewReason: reason,
        reviewedAt: now
      }
    });
    if (resolved.count !== 1) throw new AppError(409, 'La denuncia ya fue revisada');

    if (decision === 'BLOCK') {
      const blocked = await transaction.pet.updateMany({
        where: { id: report.petId, adoptionStatus: 'REVIEW_PENDING' },
        data: { adoptionStatus: 'BLOCKED', moderationBlockedAt: now }
      });
      if (blocked.count !== 1) throw new AppError(409, 'La publicación ya no está pendiente de revisión');

      await transaction.adoptionListingReport.updateMany({
        where: { petId: report.petId, status: 'PENDING' },
        data: {
          status: 'CONFIRMED',
          reviewerId: moderator.id,
          reviewReason: reason,
          reviewedAt: now
        }
      });
    } else {
      const remainingReports = await transaction.adoptionListingReport.count({
        where: { petId: report.petId, status: 'PENDING' }
      });
      if (remainingReports === 0) {
        await transaction.pet.updateMany({
          where: { id: report.petId, adoptionStatus: 'REVIEW_PENDING' },
          data: { adoptionStatus: 'AVAILABLE' }
        });
      }
    }

    const pet = await transaction.pet.findUnique({
      where: { id: report.petId },
      select: { adoptionStatus: true, moderationBlockedAt: true }
    });
    await transaction.moderationLog.create({
      data: {
        moderatorId: moderator.id,
        entity: 'AdoptionListingReport',
        entityId: reportId,
        action: decision === 'BLOCK' ? 'BLOCK_FALSE_LISTING' : 'DISMISS_FALSE_LISTING',
        reason
      }
    });
    return {
      id: reportId,
      decision,
      adoptionStatus: pet?.adoptionStatus ?? null,
      moderationBlockedAt: pet?.moderationBlockedAt ?? null
    };
  });

export const adminReactivateListing = async (petId, reason, admin) =>
  prisma.$transaction(async (transaction) => {
    const now = new Date();
    const cutoff = new Date(now.getTime() - RETENTION_WINDOW_MS);
    const pet = await transaction.pet.findUnique({
      where: { id: petId },
      select: { id: true, adoptionStatus: true, moderationBlockedAt: true }
    });
    if (!pet || pet.adoptionStatus === null) {
      throw new AppError(404, 'Publicación de adopción no encontrada');
    }
    if (pet.adoptionStatus !== 'BLOCKED') {
      throw new AppError(409, 'Solo se pueden reactivar publicaciones bloqueadas');
    }
    if (!pet.moderationBlockedAt || pet.moderationBlockedAt <= cutoff) {
      throw new AppError(409, 'Venció el plazo de 48 horas para reactivar la publicación');
    }

    const restored = await transaction.pet.updateMany({
      where: {
        id: petId,
        adoptionStatus: 'BLOCKED',
        moderationBlockedAt: { gt: cutoff }
      },
      data: { adoptionStatus: 'AVAILABLE', moderationBlockedAt: null }
    });
    if (restored.count !== 1) {
      throw new AppError(409, 'La publicación cambió mientras se intentaba reactivar');
    }

    await transaction.adoptionListingReport.updateMany({
      where: { petId, status: 'CONFIRMED' },
      data: {
        status: 'DISMISSED',
        reviewerId: admin.id,
        reviewReason: reason,
        reviewedAt: now
      }
    });
    await transaction.moderationLog.create({
      data: {
        moderatorId: admin.id,
        entity: 'Adoption',
        entityId: petId,
        action: 'REACTIVATE_FALSE_LISTING',
        reason
      }
    });
    const updated = await transaction.pet.findUnique({
      where: { id: petId },
      select: adminListingSelect
    });
    return listingToApi(updated);
  });

export const purgeExpiredBlockedListings = async (now = new Date()) => {
  const cutoff = new Date(now.getTime() - RETENTION_WINDOW_MS);
  return prisma.$transaction(async (transaction) => {
    const expiredListings = await transaction.pet.findMany({
      where: { adoptionStatus: 'BLOCKED', moderationBlockedAt: { lte: cutoff } },
      select: { id: true }
    });
    let deletedCount = 0;

    for (const candidate of expiredListings) {
      await transaction.$queryRaw`
        SELECT "id" FROM "Pet"
        WHERE "id" = ${candidate.id}
          AND "adoptionStatus" = 'BLOCKED'
          AND "moderationBlockedAt" <= ${cutoff}
        FOR UPDATE
      `;
      const pet = await transaction.pet.findFirst({
        where: {
          id: candidate.id,
          adoptionStatus: 'BLOCKED',
          moderationBlockedAt: { lte: cutoff }
        },
        select: { id: true, locationId: true }
      });
      if (!pet) continue;

      const hasLostFoundReports = await transaction.report.count({ where: { petId: pet.id } });
      const requestHistoryCount = await transaction.adoptionRequest.count({ where: { petId: pet.id } });
      const listingReportHistoryCount = await transaction.adoptionListingReport.count({ where: { petId: pet.id } });
      if (hasLostFoundReports > 0 || requestHistoryCount > 0 || listingReportHistoryCount > 0) {
        await transaction.pet.update({
          where: { id: pet.id },
          data: { adoptionStatus: null, moderationBlockedAt: null }
        });
      } else {
        await transaction.pet.delete({ where: { id: pet.id } });
      }
      if (pet.locationId !== null) {
        await transaction.location.deleteMany({
          where: {
            id: pet.locationId,
            reports: { none: {} },
            pets: { none: {} },
            vets: { none: {} }
          }
        });
      }
      deletedCount += 1;
    }
    return deletedCount;
  });
};

export const getListing = async (petId) => {
  const pet = await prisma.pet.findFirst({
    where: { id: petId, adoptionStatus: 'AVAILABLE' },
    select: listingSelect
  });
  return listingToApi(pet);
};

export const createListing = async (data, user) => {
  assertHasPhone(user);
  const pet = await prisma.pet.create({
    data: {
      name: data.name,
      species: data.species,
      breed: data.breed,
      color: data.color,
      size: data.size,
      marks: data.marks,
      description: data.description,
      adoptionStatus: 'AVAILABLE',
      publisherId: user.id,
      ...(data.latitude !== undefined ? {
        location: {
          create: {
            latitude: roundForPrivacy(data.latitude),
            longitude: roundForPrivacy(data.longitude),
            precision: 'APPROXIMATE'
          }
        }
      } : {})
    },
    select: listingSelect
  });
  return listingToApi(pet);
};

export const updateListing = async (petId, data, user) => prisma.$transaction(async (transaction) => {
  const pet = await transaction.pet.findUnique({
    where: { id: petId },
    select: { id: true, publisherId: true, adoptionStatus: true, locationId: true }
  });
  if (!pet || pet.adoptionStatus === null) throw new AppError(404, 'Publicación de adopción no encontrada');
  assertListingOwner(pet, user);
  if (pet.adoptionStatus !== 'AVAILABLE') {
    throw new AppError(409, 'Solo se pueden editar publicaciones disponibles');
  }

  const { latitude, longitude, ...details } = data;
  await transaction.pet.update({ where: { id: petId }, data: details });
  if (latitude !== undefined) {
    const locationData = {
      latitude: roundForPrivacy(latitude),
      longitude: roundForPrivacy(longitude),
      precision: 'APPROXIMATE'
    };
    if (pet.locationId) {
      await transaction.location.update({ where: { id: pet.locationId }, data: locationData });
    } else {
      await transaction.pet.update({
        where: { id: petId },
        data: { location: { create: locationData } }
      });
    }
  }
  const updated = await transaction.pet.findUnique({ where: { id: petId }, select: listingSelect });
  return listingToApi(updated);
});

export const withdrawListing = async (petId, user) => {
  const pet = await getPetOrThrow(petId);
  assertListingOwner(pet, user);
  if (pet.adoptionStatus !== 'AVAILABLE') {
    throw new AppError(409, 'La publicación ya no está disponible');
  }
  await prisma.pet.update({
    where: { id: petId },
    data: { adoptionStatus: 'WITHDRAWN' }
  });
};

export const createRequest = async (petId, { note }, user) => {
  const pet = await prisma.pet.findUnique({
    where: { id: petId },
    select: { id: true, publisherId: true, adoptionStatus: true }
  });
  if (!pet || pet.adoptionStatus === null) throw new AppError(404, 'Publicación de adopción no encontrada');
  if (pet.publisherId === user.id) throw new AppError(403, 'No puedes solicitar adoptar tu propia publicación');
  if (pet.adoptionStatus !== 'AVAILABLE') throw new AppError(409, 'La mascota ya no está disponible');
  assertHasPhone(user);

  try {
    const request = await prisma.adoptionRequest.create({
      data: { petId, applicantId: user.id, note },
      include: {
        applicant: { select: { phone: true } },
        pet: {
          select: {
            id: true,
            name: true,
            species: true,
            breed: true,
            publisher: { select: { phone: true } }
          }
        }
      }
    });
    return requestToApi(request);
  } catch (error) {
    if (error.code === 'P2002') throw new AppError(409, 'Ya enviaste una solicitud para esta mascota');
    throw error;
  }
};

export const listPetRequests = async (petId, user) => {
  const pet = await getPetOrThrow(petId);
  assertListingOwner(pet, user);
  const requests = await prisma.adoptionRequest.findMany({
    where: { petId },
    include: {
      applicant: { select: { phone: true } },
      pet: {
        select: {
          id: true,
          name: true,
          species: true,
          breed: true,
          publisher: { select: { phone: true } }
        }
      }
    },
    orderBy: { createdAt: 'asc' }
  });
  return requests.map(requestToApi);
};

export const listMyRequests = async (userId) => {
  const requests = await prisma.adoptionRequest.findMany({
    where: { applicantId: userId },
    include: {
      applicant: { select: { phone: true } },
      pet: {
        select: {
          id: true,
          name: true,
          species: true,
          breed: true,
          publisher: { select: { phone: true } }
        }
      }
    },
    orderBy: { createdAt: 'desc' }
  });
  return requests.map(requestToApi);
};

export const decideRequest = async (requestId, decision, user) => prisma.$transaction(async (transaction) => {
  const request = await transaction.adoptionRequest.findUnique({
    where: { id: requestId },
    include: {
      pet: { select: { id: true, publisherId: true, adoptionStatus: true } }
    }
  });
  if (!request) throw new AppError(404, 'Solicitud de adopción no encontrada');
  assertListingOwner(request.pet, user);
  if (request.status !== 'PENDING') throw new AppError(409, 'La solicitud ya fue resuelta');

  const resolved = await transaction.adoptionRequest.updateMany({
    where: { id: requestId, status: 'PENDING' },
    data: { status: decision === 'APPROVE' ? 'APPROVED' : 'REJECTED' }
  });
  if (resolved.count !== 1) throw new AppError(409, 'La solicitud ya fue resuelta');

  if (decision === 'APPROVE') {
    const adopted = await transaction.pet.updateMany({
      where: { id: request.petId, adoptionStatus: 'AVAILABLE' },
      data: { adoptionStatus: 'ADOPTED' }
    });
    if (adopted.count !== 1) throw new AppError(409, 'La mascota ya fue adoptada o retirada');
    await transaction.adoptionRequest.updateMany({
      where: {
        petId: request.petId,
        id: { not: requestId },
        status: 'PENDING'
      },
      data: { status: 'REJECTED' }
    });
  }

  const updated = await transaction.adoptionRequest.findUnique({
    where: { id: requestId },
    include: {
      applicant: { select: { phone: true } },
      pet: {
        select: {
          id: true,
          name: true,
          species: true,
          breed: true,
          publisher: { select: { phone: true } }
        }
      }
    }
  });
  return requestToApi(updated);
});
