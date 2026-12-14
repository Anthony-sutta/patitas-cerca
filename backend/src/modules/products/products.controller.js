import * as service from './products.service.js';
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

export const list = handle(async (req) => ({
  message: 'Catálogo de productos',
  data: await service.list(req.validated)
}));

export const listMine = handle(async (req) => ({
  message: 'Mis productos',
  data: await service.listMine(req.user)
}));

export const getQuota = handle(async (req) => ({
  message: 'Cuota mensual de productos',
  data: await service.getQuota(req.user)
}));

export const getById = handle(async (req) => ({
  message: 'Producto',
  data: await service.getById(parseId(req.params.id))
}));

export const create = handle(async (req) => ({
  status: 201,
  message: 'Producto creado',
  data: await service.create(req.validated, req.user)
}));

export const update = handle(async (req) => ({
  message: 'Producto actualizado',
  data: await service.update(parseId(req.params.id), req.validated, req.user)
}));

export const deactivate = handle(async (req) => {
  await service.deactivate(parseId(req.params.id), req.user);
  return { message: 'Producto desactivado', data: null };
});
