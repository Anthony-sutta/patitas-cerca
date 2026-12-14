import * as service from './moderation.service.js';
import { AppError } from '../../utils/errors.js';

const parseId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new AppError(400, 'Identificador no válido');
  return id;
};

export const listPendingVeterinarians = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      message: 'Veterinarias pendientes de revisión',
      data: await service.listPendingVeterinarians()
    });
  } catch (error) {
    return next(error);
  }
};

export const reviewVeterinarian = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      message: req.validated.decision === 'VERIFY'
        ? 'Veterinaria verificada'
        : 'Veterinaria suspendida',
      data: await service.reviewVeterinarian(
        parseId(req.params.id),
        req.validated,
        req.user
      )
    });
  } catch (error) {
    return next(error);
  }
};

export const listLogs = async (req, res, next) => {
  try {
    const { page, limit } = req.validated;
    const result = await service.listLogs({ skip: (page - 1) * limit, take: limit });
    return res.json({
      success: true,
      message: 'Registro de moderación',
      data: { ...result, page, limit }
    });
  } catch (error) {
    return next(error);
  }
};
