import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';

const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  phone: true,
  role: true,
  status: true,
  createdAt: true,
  vet: { select: { id: true, businessName: true, status: true, address: true, phone: true } }
};

export const getStatus = () => ({
  success: true,
  message: 'Módulo Usuarios funcionando',
  data: null
});

export const getById = async (id) => {
  const user = await prisma.user.findUnique({ where: { id }, select: publicUserSelect });
  if (!user) throw new AppError(404, 'Usuario no encontrado');
  return user;
};

export const list = async ({ skip, take }) => {
  const [data, total] = await prisma.$transaction([
    prisma.user.findMany({ skip, take, select: publicUserSelect, orderBy: { id: 'asc' } }),
    prisma.user.count()
  ]);
  return { items: data, total };
};

export const updateProfile = async (id, input) => prisma.user.update({
  where: { id },
  data: input,
  select: publicUserSelect
});

export const setStatus = async (id, status, actor, reason) => prisma.$transaction(async (transaction) => {
  const existing = await transaction.user.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new AppError(404, 'Usuario no encontrado');
  if (id === actor.id && status === 'SUSPENDED') {
    throw new AppError(409, 'No puedes suspender tu propia cuenta');
  }

  const user = await transaction.user.update({
    where: { id },
    data: { status },
    select: publicUserSelect
  });
  await transaction.moderationLog.create({
    data: {
      moderatorId: actor.id,
      entity: 'User',
      entityId: id,
      action: status === 'SUSPENDED' ? 'SUSPEND' : 'ACTIVATE',
      reason
    }
  });
  return user;
});

export const deactivate = async (id) => {
  if (!(await prisma.user.findUnique({ where: { id }, select: { id: true } }))) {
    throw new AppError(404, 'Usuario no encontrado');
  }
  return prisma.user.update({
    where: { id },
    data: { status: 'SUSPENDED' },
    select: publicUserSelect
  });
};
