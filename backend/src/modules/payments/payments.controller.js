import * as service from './payments.service.js';
import { AppError } from '../../utils/errors.js';

const parseId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new AppError(400, 'Identificador no válido');
  return id;
};

const handle = (operation) => async (req, res, next) => {
  try {
    const result = await operation(req);
    return res.status(result.status ?? 200).json({
      success: true,
      message: result.message,
      data: result.data ?? null
    });
  } catch (error) {
    return next(error);
  }
};

export const listMine = handle(async (req) => ({
  message: 'Mis pagos',
  data: await service.listMine(req.user)
}));

export const listPending = handle(async () => ({
  message: 'Pagos pendientes de revisión',
  data: await service.listPending()
}));

export const getById = handle(async (req) => ({
  message: 'Pago',
  data: await service.getById(parseId(req.params.id), req.user)
}));

export const createPlanPayment = handle(async (req) => ({
  status: 201,
  message: 'Solicitud de pago del plan registrada',
  data: await service.createPlanPayment(req.validated, req.user)
}));

export const createPromotionPayment = handle(async (req) => ({
  status: 201,
  message: 'Solicitud de pago de promoción registrada',
  data: await service.createPromotionPayment(req.validated, req.user)
}));

export const review = handle(async (req) => ({
  message: req.validated.decision === 'CONFIRM' ? 'Pago confirmado' : 'Pago rechazado',
  data: await service.review(
    parseId(req.params.id),
    req.validated,
    req.user
  )
}));
