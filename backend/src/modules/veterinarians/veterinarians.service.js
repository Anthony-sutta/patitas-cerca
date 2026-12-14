import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';

const publicSelect = {
  id: true,
  businessName: true,
  address: true,
  phone: true,
  status: true,
  location: { select: { latitude: true, longitude: true, precision: true } }
};

const toPublic = (vet) => ({
  ...vet,
  location: vet.location ? {
    ...vet.location,
    precision: 'EXACT'
  } : null
});

export const listVerified = async ({ search } = {}) => {
  const vets = await prisma.veterinarian.findMany({
    where: {
      status: 'VERIFIED',
      ...(search ? { businessName: { contains: search, mode: 'insensitive' } } : {})
    },
    select: publicSelect,
    orderBy: { businessName: 'asc' }
  });
  return vets.map(toPublic);
};

export const getById = async (id) => {
  const vet = await prisma.veterinarian.findFirst({
    where: { id, status: 'VERIFIED' },
    select: publicSelect
  });
  if (!vet) throw new AppError(404, 'Veterinaria no encontrada');
  return toPublic(vet);
};

export const getMine = async (userId) => {
  const vet = await prisma.veterinarian.findUnique({
    where: { userId },
    select: publicSelect
  });
  if (!vet) throw new AppError(404, 'Perfil de veterinaria no encontrado');
  return vet;
};

export const updateMine = async (userId, input) => prisma.$transaction(async (transaction) => {
  const vet = await transaction.veterinarian.findUnique({
    where: { userId },
    select: { id: true, address: true, locationId: true }
  });
  if (!vet) throw new AppError(404, 'Perfil de veterinaria no encontrado');

  const { name, latitude, longitude, ...fields } = input;
  if (Object.keys(fields).length) {
    await transaction.veterinarian.update({
      where: { id: vet.id },
      data: fields
    });
  }
  if (name !== undefined || fields.phone !== undefined) {
    await transaction.user.update({
      where: { id: userId },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(fields.phone !== undefined ? { phone: fields.phone } : {})
      }
    });
  }

  if (latitude !== undefined && longitude !== undefined) {
    const locationData = {
      latitude,
      longitude,
      precision: 'EXACT',
      address: fields.address ?? vet.address
    };
    if (vet.locationId) {
      await transaction.location.update({ where: { id: vet.locationId }, data: locationData });
    } else {
      await transaction.veterinarian.update({
        where: { id: vet.id },
        data: { location: { create: locationData } }
      });
    }
  } else if (fields.address !== undefined && vet.locationId) {
    await transaction.location.update({
      where: { id: vet.locationId },
      data: { address: fields.address }
    });
  }

  return transaction.veterinarian.findUnique({
    where: { id: vet.id },
    select: publicSelect
  });
});
