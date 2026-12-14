import * as service from './locations.service.js';
import { AppError } from '../../utils/errors.js';

export const findNearby = async (req, res, next) => {
  try {
    const { latitude, longitude, radiusMeters } = req.validated;
    return res.json({
      success: true,
      message: 'Resultados cercanos',
      data: await service.findNearby({ latitude, longitude, radiusMeters })
    });
  } catch (error) {
    if (error.code === 'P2010') {
      return next(new AppError(503, 'La búsqueda geoespacial no está disponible; aplica la migración PostGIS'));
    }
    return next(error);
  }
};
