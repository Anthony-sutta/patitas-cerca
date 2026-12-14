import * as service from './notifications.service.js';
import { AppError } from '../../utils/errors.js';

const parseId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new AppError(400, 'Identificador no válido');
  return id;
};

export const listMine = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      message: 'Mis notificaciones',
      data: await service.listMine(req.user.id)
    });
  } catch (error) {
    return next(error);
  }
};

export const markRead = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      message: 'Notificación marcada como leída',
      data: await service.markRead(parseId(req.params.id), req.user.id)
    });
  } catch (error) {
    return next(error);
  }
};

export const markAllRead = async (req, res, next) => {
  try {
    return res.json({
      success: true,
      message: 'Notificaciones marcadas como leídas',
      data: await service.markAllRead(req.user.id)
    });
  } catch (error) {
    return next(error);
  }
};
