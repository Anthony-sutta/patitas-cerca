import * as service from './auth.service.js';

export const getStatus = (req, res) => {
  res.json({ success: true, message: 'Módulo Autenticación funcionando', data: null });
};

export const register = async (req, res, next) => {
  try {
    const result = await service.register(req.validated);
    return res.status(201).json({
      success: true,
      message: result.user.role === 'VET'
        ? 'Cuenta creada; la veterinaria está pendiente de verificación'
        : 'Cuenta creada correctamente',
      data: result
    });
  } catch (error) {
    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const result = await service.login(req.validated);
    return res.status(200).json({ success: true, message: 'Sesión iniciada', data: result });
  } catch (error) {
    return next(error);
  }
};

export const googleAuth = async (req, res, next) => {
  try {
    const result = await service.googleAuth(req.validated);
    return res.status(200).json({ success: true, message: 'Sesión iniciada con Google', data: result });
  } catch (error) {
    return next(error);
  }
};

export const logout = (req, res) => res.status(200).json({
  success: true,
  message: 'Sesión cerrada; elimina el token del cliente',
  data: null
});
