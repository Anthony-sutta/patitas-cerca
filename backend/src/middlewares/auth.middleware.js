import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/errors.js';

const jwtSecret = () => {
  if (!process.env.JWT_SECRET) {
    throw new AppError(500, 'La autenticación no está configurada');
  }
  return process.env.JWT_SECRET;
};

export const authenticate = async (req, res, next) => {
  try {
    const authorization = req.get('authorization');
    const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) throw new AppError(401, 'Se requiere autenticación');

    const secret = jwtSecret();
    let payload;
    try {
      payload = jwt.verify(token, secret);
    } catch {
      throw new AppError(401, 'El token no es válido o ha expirado');
    }

    const userId = Number(payload.sub);
    if (!Number.isInteger(userId)) throw new AppError(401, 'El token no es válido');

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, status: true, phone: true, vet: { select: { id: true, status: true } } }
    });
    if (!user || user.status !== 'ACTIVE') {
      throw new AppError(401, 'La cuenta no está disponible');
    }

    req.user = { id: user.id, role: user.role, phone: user.phone, vetId: user.vet?.id ?? null };
    return next();
  } catch (error) {
    return next(error);
  }
};

export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return next(new AppError(401, 'Se requiere autenticación'));
  if (!roles.includes(req.user.role)) return next(new AppError(403, 'No tienes permiso para esta operación'));
  return next();
};

export const isModerator = (user) => ['MODERATOR', 'ADMIN'].includes(user?.role);
