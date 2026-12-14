import * as service from './promotions.service.js';
import { AppError } from '../../utils/errors.js';

const parseId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new AppError(400, 'Identificador no válido');
  return id;
};

const handle = (operation) => async (req, res, next) => {
  try {
    const result = await operation(req);
    return res.json({
      success: true,
      message: result.message,
      data: result.data ?? null
    });
  } catch (error) {
    return next(error);
  }
};

export const listActive = handle(async () => ({
  message: 'Productos promocionados',
  data: await service.listActive()
}));

export const listMine = handle(async (req) => ({
  message: 'Mis promociones',
  data: await service.listMine(req.user)
}));

export const getById = handle(async (req) => ({
  message: 'Promoción',
  data: await service.getById(parseId(req.params.id))
}));
