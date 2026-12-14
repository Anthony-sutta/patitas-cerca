import * as service from './users.service.js';

export const getStatus = (req, res) => res.json(service.getStatus());

export const getMe = async (req, res, next) => {
  try {
    return res.json({ success: true, message: 'Perfil del usuario', data: await service.getById(req.user.id) });
  } catch (error) {
    return next(error);
  }
};

export const updateMe = async (req, res, next) => {
  try {
    const data = await service.updateProfile(req.user.id, req.validated);
    return res.json({ success: true, message: 'Perfil actualizado', data });
  } catch (error) {
    return next(error);
  }
};

export const list = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const result = await service.list({ skip: (page - 1) * limit, take: limit });
    return res.json({ success: true, message: 'Usuarios', data: { ...result, page, limit } });
  } catch (error) {
    return next(error);
  }
};

export const getById = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ success: false, message: 'Identificador no válido', data: null });
    }
    return res.json({ success: true, message: 'Usuario', data: await service.getById(id) });
  } catch (error) {
    return next(error);
  }
};

export const setStatus = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ success: false, message: 'Identificador no válido', data: null });
    }
    const data = await service.setStatus(id, req.validated.status, req.user, req.validated.reason);
    return res.json({ success: true, message: 'Estado de usuario actualizado', data });
  } catch (error) {
    return next(error);
  }
};

export const deactivate = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ success: false, message: 'Identificador no válido', data: null });
    }
    const data = await service.deactivate(id);
    return res.json({ success: true, message: 'Cuenta desactivada', data });
  } catch (error) {
    return next(error);
  }
};
