import * as service from './veterinarians.service.js';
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
      message: 'Veterinarias verificadas',
      data: await service.listVerified(req.validated)
    });
  } catch (error) {
    return next(error);
  }
};

export const getById = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      message: 'Veterinaria',
      data: await service.getById(parseId(req.params.id))
    });
  } catch (error) {
    return next(error);
  }
};

export const getMine = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      message: 'Mi perfil de veterinaria',
      data: await service.getMine(req.user.id)
    });
  } catch (error) {
    return next(error);
  }
};

export const updateMine = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      message: 'Perfil de veterinaria actualizado',
      data: await service.updateMine(req.user.id, req.validated)
    });
  } catch (error) {
    return next(error);
  }
};
