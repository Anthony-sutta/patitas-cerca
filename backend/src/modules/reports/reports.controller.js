import * as reportService from './reports.service.js';
import * as matchesService from '../matches/matches.service.js';
import { AppError } from '../../utils/errors.js';

const parseId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(400, 'Identificador no válido');
  return id;
};

export const getAll = async (req, res, next) => {
  try {
    const reports = await reportService.getAll(req.validated);
    return res.status(200).json({ success: true, message: 'Reportes', data: reports });
  } catch (error) {
    return next(error);
  }
};

export const getAdminAll = async (req, res, next) => {
  try {
    const reports = await reportService.getAdminAll();
    return res.status(200).json({ success: true, message: 'Todos los reportes para administración', data: reports });
  } catch (error) {
    return next(error);
  }
};

export const getMine = async (req, res, next) => {
  try {
    const reports = await reportService.getMine(req.user.id);
    return res.status(200).json({ success: true, message: 'Mis reportes', data: reports });
  } catch (error) {
    return next(error);
  }
};

export const getById = async (req, res, next) => {
  try {
    const report = await reportService.getById(parseId(req.params.id));
    if (!report) throw new AppError(404, 'Reporte no encontrado');
    return res.status(200).json({ success: true, message: 'Reporte', data: report });
  } catch (error) {
    return next(error);
  }
};

export const getMatches = async (req, res, next) => {
  try {
    const matches = await matchesService.listForReport(parseId(req.params.id));
    return res.status(200).json({
      success: true,
      message: 'Posibles coincidencias del reporte',
      data: matches
    });
  } catch (error) {
    return next(error);
  }
};

export const create = async (req, res, next) => {
  try {
    const report = await reportService.create(req.validated, req.user);
    return res.status(201).json({
      success: true,
      message: 'Reporte registrado correctamente',
      data: report
    });
  } catch (error) {
    return next(error);
  }
};

export const update = async (req, res, next) => {
  try {
    const report = await reportService.update(parseId(req.params.id), req.validated, req.user);
    return res.status(200).json({
      success: true,
      message: 'Reporte actualizado correctamente',
      data: report
    });
  } catch (error) {
    return next(error);
  }
};

export const close = async (req, res, next) => {
  try {
    const report = await reportService.close(
      parseId(req.params.id),
      req.validated.motivo,
      req.user
    );
    return res.status(200).json({
      success: true,
      message: 'Reporte cerrado correctamente',
      data: report
    });
  } catch (error) {
    return next(error);
  }
};

export const deactivate = async (req, res, next) => {
  try {
    const report = await reportService.deactivate(
      parseId(req.params.id),
      req.validated.reason,
      req.user
    );
    return res.status(200).json({
      success: true,
      message: 'Reporte desactivado; ya no aparece en el mapa ni en la lista pública',
      data: report
    });
  } catch (error) {
    return next(error);
  }
};

export const reactivate = async (req, res, next) => {
  try {
    const report = await reportService.reactivate(
      parseId(req.params.id),
      req.validated.reason,
      req.user
    );
    return res.status(200).json({
      success: true,
      message: 'Reporte reactivado; la publicación vuelve a estar visible',
      data: report
    });
  } catch (error) {
    return next(error);
  }
};

export const remove = async (req, res, next) => {
  try {
    await reportService.remove(parseId(req.params.id), req.user);
    return res.status(200).json({
      success: true,
      message: 'Reporte eliminado correctamente',
      data: null
    });
  } catch (error) {
    return next(error);
  }
};
