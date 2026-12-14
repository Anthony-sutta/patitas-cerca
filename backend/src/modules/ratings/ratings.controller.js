import * as service from './ratings.service.js';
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

export const listByProduct = handle(async (req) => ({
  message: 'Calificaciones del producto',
  data: await service.listByProduct(parseId(req.params.productId))
}));

export const createOrUpdate = handle(async (req) => ({
  status: 201,
  message: 'Calificación registrada',
  data: await service.createOrUpdate(
    parseId(req.params.productId),
    req.validated,
    req.user
  )
}));

export const remove = handle(async (req) => {
  await service.remove(parseId(req.params.productId), req.user);
  return { message: 'Calificación eliminada', data: null };
});
