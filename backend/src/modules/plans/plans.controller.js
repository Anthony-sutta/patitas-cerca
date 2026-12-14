import * as service from './plans.service.js';
import { AppError } from '../../utils/errors.js';

export const listOptions = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      message: 'Planes disponibles',
      data: service.getOptions()
    });
  } catch (error) {
    return next(error);
  }
};

export const getMine = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      message: 'Plan de la veterinaria',
      data: await service.getCurrentPlan(req.user.id)
    });
  } catch (error) {
    return next(error);
  }
};

export const listAllForAdmin = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      message: 'Planes contratados',
      data: await service.listAllForAdmin()
    });
  } catch (error) {
    return next(error);
  }
};

export const cancel = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new AppError(400, 'Identificador no válido');
    return res.json({
      success: true,
      message: 'Plan cancelado',
      data: await service.cancelPlan(id, req.validated.reason, req.user.id)
    });
  } catch (error) {
    return next(error);
  }
};
