import * as service from './pets.service.js';
import * as adoptions from '../adoptions/adoptions.service.js';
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
      message: 'Mascotas publicadas',
      data: await service.list(req.validated)
    });
  } catch (error) {
    return next(error);
  }
};

export const getById = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      message: 'Mascota',
      data: await service.getById(parseId(req.params.id))
    });
  } catch (error) {
    return next(error);
  }
};

export const create = async (req, res, next) => {
  try {
    return res.status(201).json({
      success: true,
      message: 'Mascota publicada',
      data: await adoptions.createListing(req.validated, req.user)
    });
  } catch (error) {
    return next(error);
  }
};

export const update = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      message: 'Mascota actualizada',
      data: await adoptions.updateListing(parseId(req.params.id), req.validated, req.user)
    });
  } catch (error) {
    return next(error);
  }
};

export const remove = async (req, res, next) => {
  try {
    await adoptions.withdrawListing(parseId(req.params.id), req.user);
    return res.json({ success: true, message: 'Publicación retirada', data: null });
  } catch (error) {
    return next(error);
  }
};
