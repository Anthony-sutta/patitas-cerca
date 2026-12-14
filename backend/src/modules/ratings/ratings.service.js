import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';

const recalculateProductRating = async (transaction, productId) => {
  const aggregate = await transaction.rating.aggregate({
    where: { productId },
    _avg: { score: true },
    _count: { _all: true }
  });
  await transaction.product.update({
    where: { id: productId },
    data: {
      avgRating: aggregate._avg.score ?? 0,
      ratingCount: aggregate._count._all
    }
  });
};

export const listByProduct = async (productId) => {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, avgRating: true, ratingCount: true }
  });
  if (!product) throw new AppError(404, 'Producto no encontrado');

  const ratings = await prisma.rating.findMany({
    where: { productId },
    select: { id: true, score: true, comment: true, createdAt: true, updatedAt: true },
    orderBy: { createdAt: 'desc' }
  });
  return { average: product.avgRating, count: product.ratingCount, items: ratings };
};

export const createOrUpdate = async (productId, data, user) => prisma.$transaction(async (transaction) => {
  await transaction.$queryRaw`
    SELECT "id" FROM "Product" WHERE "id" = ${productId} FOR UPDATE
  `;
  const product = await transaction.product.findUnique({
    where: { id: productId },
    select: { id: true, vet: { select: { userId: true, status: true } } }
  });
  if (!product || product.vet.status !== 'VERIFIED') {
    throw new AppError(404, 'Producto no encontrado');
  }
  if (product.vet.userId === user.id) {
    throw new AppError(403, 'No puedes calificar tus propios productos');
  }

  const rating = await transaction.rating.upsert({
    where: { userId_productId: { userId: user.id, productId } },
    create: {
      userId: user.id,
      productId,
      score: data.score,
      comment: data.comment
    },
    update: { score: data.score, comment: data.comment }
  });
  await recalculateProductRating(transaction, productId);
  return rating;
});

export const remove = async (productId, user) => prisma.$transaction(async (transaction) => {
  await transaction.$queryRaw`
    SELECT "id" FROM "Product" WHERE "id" = ${productId} FOR UPDATE
  `;
  const rating = await transaction.rating.findUnique({
    where: { userId_productId: { userId: user.id, productId } },
    select: { id: true }
  });
  if (!rating) throw new AppError(404, 'No existe una calificación tuya para este producto');
  await transaction.rating.delete({ where: { id: rating.id } });
  await recalculateProductRating(transaction, productId);
});
