import * as service from './matches.service.js';
import { AppError } from '../../utils/errors.js';

const parseId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new AppError(400, 'Identificador no válido');
  return id;
};

export const list = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      message: 'Coincidencias',
      data: await service.listAll(req.validated)
    });
  } catch (error) {
    return next(error);
  }
};

export const getById = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      message: 'Coincidencia',
      data: await service.getById(parseId(req.params.id))
    });
  } catch (error) {
    return next(error);
  }
};

export const review = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      message: 'Coincidencia revisada',
      data: await service.reviewMatch(
        parseId(req.params.id),
        req.validated.status,
        req.validated.reason,
        req.user
      )
    });
  } catch (error) {
    return next(error);
  }
};
