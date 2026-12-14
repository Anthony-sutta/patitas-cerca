import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';

const promotionInclude = {
  product: {
    include: {
      photos: { select: { id: true, url: true } },
      vet: {
        select: {
          id: true,
          businessName: true,
          address: true,
          phone: true
        }
      }
    }
  }
};

const promotionToApi = (promotion) => ({
  id: promotion.id,
  label: promotion.status === 'ACTIVE' ? 'Promocionado' : null,
  status: promotion.status,
  startsAt: promotion.startsAt,
  endsAt: promotion.endsAt,
  durationDays: promotion.durationDays,
  product: promotion.product
});

export const listActive = async () => {
  const now = new Date();
  const promotions = await prisma.promotion.findMany({
    where: {
      status: 'ACTIVE',
      startsAt: { lte: now },
      endsAt: { gt: now },
      product: { status: 'ACTIVE', vet: { status: 'VERIFIED' } }
    },
    include: promotionInclude,
    orderBy: { startsAt: 'desc' }
  });
  return promotions.map(promotionToApi);
};

export const listMine = async (user) => {
  const promotions = await prisma.promotion.findMany({
    where: { product: { vet: { userId: user.id } } },
    include: promotionInclude,
    orderBy: { createdAt: 'desc' }
  });
  return promotions.map(promotionToApi);
};

export const getById = async (id) => {
  const promotion = await prisma.promotion.findUnique({
    where: { id },
    include: promotionInclude
  });
  const now = new Date();
  if (
    !promotion
    || promotion.status !== 'ACTIVE'
    || !promotion.startsAt
    || promotion.startsAt > now
    || !promotion.endsAt
    || promotion.endsAt <= now
  ) {
    throw new AppError(404, 'Promoción no encontrada');
  }
  return promotionToApi(promotion);
};
