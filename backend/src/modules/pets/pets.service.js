import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';

const include = {
  location: { select: { latitude: true, longitude: true, precision: true } }
};

const publicPet = (pet) => {
  if (!pet) throw new AppError(404, 'Mascota no encontrada');
  return {
    ...pet,
    location: pet.location ? {
      latitude: Math.round(pet.location.latitude * 100) / 100,
      longitude: Math.round(pet.location.longitude * 100) / 100,
      precision: 'APPROXIMATE'
    } : null
  };
};

export const list = async ({ species, status = 'AVAILABLE' } = {}) => {
  const pets = await prisma.pet.findMany({
    where: {
      adoptionStatus: status,
      ...(species ? { species: { equals: species, mode: 'insensitive' } } : {})
    },
    include,
    orderBy: { createdAt: 'desc' }
  });
  return pets.map(publicPet);
};

export const getById = async (id) => {
  const pet = await prisma.pet.findFirst({
    where: { id, adoptionStatus: { not: null } },
    include
  });
  return publicPet(pet);
};
