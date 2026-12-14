import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';

export const listPendingVeterinarians = async () => prisma.veterinarian.findMany({
  where: { status: 'PENDING' },
  select: {
    id: true,
    businessName: true,
    address: true,
    phone: true,
    createdAt: true,
    user: { select: { id: true, name: true, email: true } }
  },
  orderBy: { createdAt: 'asc' }
});

export const reviewVeterinarian = async (id, { decision, reason }, moderator) =>
  prisma.$transaction(async (transaction) => {
    const veterinarian = await transaction.veterinarian.findUnique({
      where: { id },
      select: { id: true, status: true }
    });
    if (!veterinarian) throw new AppError(404, 'Veterinaria no encontrada');

    const status = decision === 'VERIFY' ? 'VERIFIED' : 'SUSPENDED';
    const updated = await transaction.veterinarian.update({
      where: { id },
      data: { status },
      select: {
        id: true,
        businessName: true,
        status: true,
        userId: true
      }
    });
    await transaction.moderationLog.create({
      data: {
        moderatorId: moderator.id,
        entity: 'Veterinarian',
        entityId: id,
        action: decision,
        reason: reason ?? (decision === 'VERIFY' ? 'Verificación aprobada' : 'Suspendida por moderación')
      }
    });
    return updated;
  });

export const listLogs = async ({ skip, take }) => {
  const [items, total] = await prisma.$transaction([
    prisma.moderationLog.findMany({
      skip,
      take,
      include: { moderator: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' }
    }),
    prisma.moderationLog.count()
  ]);
  return { items, total };
};
