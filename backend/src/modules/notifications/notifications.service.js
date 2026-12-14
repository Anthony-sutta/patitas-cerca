import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';

export const listMine = async (userId) => prisma.notification.findMany({
  where: { userId },
  select: { id: true, message: true, read: true, createdAt: true },
  orderBy: { createdAt: 'desc' },
  take: 100
});

export const markRead = async (id, userId) => {
  const updated = await prisma.notification.updateMany({
    where: { id, userId },
    data: { read: true }
  });
  if (updated.count !== 1) throw new AppError(404, 'Notificación no encontrada');
  return prisma.notification.findUnique({
    where: { id },
    select: { id: true, message: true, read: true, createdAt: true }
  });
};

export const markAllRead = async (userId) => {
  const result = await prisma.notification.updateMany({
    where: { userId, read: false },
    data: { read: true }
  });
  return { updated: result.count };
};
