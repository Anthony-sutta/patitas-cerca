import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';

export const getOptions = () => {
  const raw = process.env.PLAN_OPTIONS_JSON;
  if (!raw) throw new AppError(503, 'Los planes de pago aún no están configurados');

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new AppError(500, 'La configuración de planes no es válida');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new AppError(500, 'La configuración de planes no es válida');
  }

  const options = Object.entries(parsed)
    .map(([limit, price]) => ({
      monthlyLimit: Number(limit),
      price: Number(price)
    }));
  if (options.some(({ monthlyLimit, price }) =>
    !Number.isInteger(monthlyLimit) || monthlyLimit <= 10
    || !Number.isFinite(price) || price <= 0
  )) {
    throw new AppError(500, 'La configuración de planes no es válida');
  }
  return options.sort((first, second) => first.monthlyLimit - second.monthlyLimit);
};

export const getOption = (monthlyLimit) => {
  const option = getOptions().find((item) => item.monthlyLimit === monthlyLimit);
  if (!option) throw new AppError(400, 'El plan seleccionado no está disponible');
  return option;
};

export const getCurrentPlan = async (userId) => {
  const vet = await prisma.veterinarian.findUnique({
    where: { userId },
    select: { id: true }
  });
  if (!vet) throw new AppError(403, 'La cuenta no tiene un perfil de veterinaria');

  return prisma.plan.findFirst({
    where: { vetId: vet.id, active: true, endsAt: { gt: new Date() } },
    select: { id: true, monthlyLimit: true, price: true, startsAt: true, endsAt: true },
    orderBy: { endsAt: 'desc' }
  });
};

export const listAllForAdmin = async () => {
  const plans = await prisma.plan.findMany({
    include: {
      vet: {
        select: {
          businessName: true,
          status: true,
          user: { select: { id: true, email: true, status: true } }
        }
      }
    },
    orderBy: { id: 'desc' }
  });
  return plans.map((plan) => ({
    id: plan.id,
    monthlyLimit: plan.monthlyLimit,
    price: plan.price,
    active: plan.active,
    startsAt: plan.startsAt,
    endsAt: plan.endsAt,
    veterinarian: plan.vet.businessName,
    veterinarianStatus: plan.vet.status,
    userId: plan.vet.user.id,
    email: plan.vet.user.email,
    userStatus: plan.vet.user.status
  }));
};

export const cancelPlan = async (id, reason, adminId) => prisma.$transaction(async (transaction) => {
  const plan = await transaction.plan.findUnique({
    where: { id },
    select: { id: true, active: true }
  });
  if (!plan) throw new AppError(404, 'Plan no encontrado');
  if (!plan.active) throw new AppError(409, 'El plan ya no está activo');

  const now = new Date();
  const updated = await transaction.plan.update({
    where: { id },
    data: { active: false, endsAt: now },
    select: { id: true, monthlyLimit: true, active: true, endsAt: true }
  });
  await transaction.moderationLog.create({
    data: {
      moderatorId: adminId,
      entity: 'Plan',
      entityId: id,
      action: 'CANCEL',
      reason
    }
  });
  return updated;
});
