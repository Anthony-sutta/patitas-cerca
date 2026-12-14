import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import { getOption } from '../plans/plans.service.js';

const paymentInclude = {
  plan: { include: { vet: { select: { userId: true, businessName: true } } } },
  promotion: {
    include: {
      product: { include: { vet: { select: { userId: true, businessName: true } } } }
    }
  },
  confirmedBy: { select: { id: true, name: true } }
};

const paymentToApi = (payment) => ({
  id: payment.id,
  kind: payment.kind,
  status: payment.status,
  amount: payment.amount,
  voucherUrl: payment.voucherUrl,
  createdAt: payment.createdAt,
  confirmedAt: payment.confirmedAt,
  confirmedBy: payment.confirmedBy,
  plan: payment.plan ? {
    monthlyLimit: payment.plan.monthlyLimit,
    veterinarian: payment.plan.vet.businessName
  } : null,
  promotion: payment.promotion ? {
    durationDays: payment.promotion.durationDays,
    productName: payment.promotion.product.name,
    veterinarian: payment.promotion.product.vet.businessName
  } : null
});

const verifiedVet = async (transaction, userId) => {
  const vet = await transaction.veterinarian.findUnique({
    where: { userId },
    select: { id: true, businessName: true, status: true }
  });
  if (!vet) throw new AppError(403, 'La cuenta no tiene un perfil de veterinaria');
  if (vet.status !== 'VERIFIED') throw new AppError(403, 'La veterinaria debe estar verificada');
  return vet;
};

const promotionPrice = (durationDays) => {
  const perDay = Number(process.env.PROMOTION_PRICE_PER_DAY);
  if (!Number.isFinite(perDay) || perDay <= 0) {
    throw new AppError(503, 'El precio de las promociones aún no está configurado');
  }
  return Math.round(perDay * durationDays * 100) / 100;
};

const paymentOwnerId = (payment) =>
  payment.plan?.vet.userId ?? payment.promotion?.product.vet.userId;

const addCalendarMonth = (date) => {
  const nextMonth = date.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), nextMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(
    date.getUTCFullYear(),
    nextMonth,
    Math.min(date.getUTCDate(), lastDay),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds(),
    date.getUTCMilliseconds()
  ));
};

export const createPlanPayment = async ({ monthlyLimit, voucherUrl }, user) => {
  const option = getOption(monthlyLimit);
  return prisma.$transaction(async (transaction) => {
    const vet = await verifiedVet(transaction, user.id);
    const plan = await transaction.plan.create({
      data: {
        vetId: vet.id,
        monthlyLimit: option.monthlyLimit,
        price: option.price,
        active: false
      }
    });
    const payment = await transaction.payment.create({
      data: {
        kind: 'PLAN',
        amount: option.price,
        voucherUrl,
        planId: plan.id
      },
      include: paymentInclude
    });
    return paymentToApi(payment);
  });
};

export const createPromotionPayment = async ({ productId, durationDays, voucherUrl }, user) => {
  const amount = promotionPrice(durationDays);
  return prisma.$transaction(async (transaction) => {
    const vet = await verifiedVet(transaction, user.id);
    const product = await transaction.product.findUnique({
      where: { id: productId },
      select: { id: true, vetId: true, status: true }
    });
    if (!product || product.vetId !== vet.id) {
      throw new AppError(404, 'Producto de la veterinaria no encontrado');
    }
    if (product.status !== 'ACTIVE') throw new AppError(409, 'El producto debe estar activo');

    const promotion = await transaction.promotion.create({
      data: { productId, durationDays },
      select: { id: true }
    });
    const payment = await transaction.payment.create({
      data: {
        kind: 'PROMOTION',
        amount,
        voucherUrl,
        promotionId: promotion.id
      },
      include: paymentInclude
    });
    return paymentToApi(payment);
  });
};

export const listMine = async (user) => {
  const payments = await prisma.payment.findMany({
    where: {
      OR: [
        { plan: { vet: { userId: user.id } } },
        { promotion: { product: { vet: { userId: user.id } } } }
      ]
    },
    include: paymentInclude,
    orderBy: { createdAt: 'desc' }
  });
  return payments.map(paymentToApi);
};

export const listPending = async () => {
  const payments = await prisma.payment.findMany({
    where: { status: 'PENDING' },
    include: paymentInclude,
    orderBy: { createdAt: 'asc' }
  });
  return payments.map(paymentToApi);
};

export const getById = async (id, user) => {
  const payment = await prisma.payment.findUnique({ where: { id }, include: paymentInclude });
  if (!payment) throw new AppError(404, 'Pago no encontrado');
  if (paymentOwnerId(payment) !== user.id && !['MODERATOR', 'ADMIN'].includes(user.role)) {
    throw new AppError(403, 'No tienes permiso para consultar este pago');
  }
  return paymentToApi(payment);
};

export const review = async (id, { decision, reason }, moderator) => prisma.$transaction(async (transaction) => {
  const payment = await transaction.payment.findUnique({
    where: { id },
    include: paymentInclude
  });
  if (!payment) throw new AppError(404, 'Pago no encontrado');
  if (payment.status !== 'PENDING') throw new AppError(409, 'El pago ya fue revisado');

  const now = new Date();
  if (decision === 'REJECT') {
    const updated = await transaction.payment.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'REJECTED', confirmedById: moderator.id, confirmedAt: now }
    });
    if (updated.count !== 1) throw new AppError(409, 'El pago ya fue revisado');
    if (payment.promotionId) {
      await transaction.promotion.update({
        where: { id: payment.promotionId },
        data: { status: 'CANCELLED' }
      });
    }
  } else {
    const updated = await transaction.payment.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'CONFIRMED', confirmedById: moderator.id, confirmedAt: now }
    });
    if (updated.count !== 1) throw new AppError(409, 'El pago ya fue revisado');

    if (payment.kind === 'PLAN' && payment.plan) {
      await transaction.$queryRaw`
        SELECT "id" FROM "Veterinarian" WHERE "id" = ${payment.plan.vetId} FOR UPDATE
      `;
      await transaction.plan.updateMany({
        where: { vetId: payment.plan.vetId, active: true },
        data: { active: false }
      });
      await transaction.plan.update({
        where: { id: payment.planId },
        data: {
          active: true,
          startsAt: now,
          endsAt: addCalendarMonth(now)
        }
      });
    } else if (payment.promotion) {
      await transaction.promotion.update({
        where: { id: payment.promotionId },
        data: {
          status: 'ACTIVE',
          startsAt: now,
          endsAt: new Date(now.getTime() + payment.promotion.durationDays * 24 * 60 * 60 * 1000)
        }
      });
    }
  }

  await transaction.moderationLog.create({
    data: {
      moderatorId: moderator.id,
      entity: 'Payment',
      entityId: id,
      action: decision,
      reason: reason ?? 'Comprobante de pago confirmado'
    }
  });
  const updatedPayment = await transaction.payment.findUnique({
    where: { id },
    include: paymentInclude
  });
  return paymentToApi(updatedPayment);
});
