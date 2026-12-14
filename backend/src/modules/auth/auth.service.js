import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';

const publicUser = ({ id, email, name, phone, role, status, vet }) => ({
  id, email, name, phone, role, status,
  veterinarian: vet ? {
    id: vet.id,
    businessName: vet.businessName,
    status: vet.status
  } : null
});

const getTokenConfig = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new AppError(500, 'La autenticación no está configurada');
  const expiresIn = process.env.JWT_EXPIRES_IN || '8h';

  try {
    jwt.sign({ role: 'CITIZEN' }, secret, { subject: 'configuration-check', expiresIn });
  } catch {
    throw new AppError(500, 'La configuración de autenticación no es válida');
  }

  return { secret, expiresIn };
};

const createToken = (user, { secret, expiresIn }) => jwt.sign({ role: user.role }, secret, {
    subject: String(user.id),
    expiresIn
  });

export const register = async (input) => {
  const tokenConfig = getTokenConfig();
  const passwordHash = await bcrypt.hash(input.password, 12);
  try {
    const user = await prisma.user.create({
      data: {
        email: input.email,
        passwordHash,
        name: input.name,
        phone: input.phone,
        role: input.role,
        ...(input.role === 'VET' ? {
          vet: {
            create: {
              businessName: input.businessName,
              address: input.address,
              phone: input.phone,
              ...(input.latitude !== undefined ? {
                location: {
                  create: {
                    latitude: input.latitude,
                    longitude: input.longitude,
                    precision: 'EXACT',
                    address: input.address
                  }
                }
              } : {})
            }
          }
        } : {})
      },
      include: { vet: true }
    });

    return { user: publicUser(user), token: createToken(user, tokenConfig) };
  } catch (error) {
    if (error.code === 'P2002') throw new AppError(409, 'El correo ya está registrado');
    throw error;
  }
};

export const login = async ({ email, password }) => {
  const user = await prisma.user.findUnique({ where: { email }, include: { vet: true } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError(401, 'Correo o contraseña incorrectos');
  }
  if (user.status !== 'ACTIVE') throw new AppError(403, 'La cuenta está suspendida');
  return { user: publicUser(user), token: createToken(user, getTokenConfig()) };
};

export const googleAuth = async (input) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) throw new AppError(503, 'El inicio de sesión con Google no está configurado');

  let googleUser;
  try {
    const ticket = await new OAuth2Client(clientId).verifyIdToken({
      idToken: input.credential,
      audience: clientId
    });
    googleUser = ticket.getPayload();
  } catch {
    throw new AppError(401, 'El token de Google no es válido');
  }
  if (!googleUser?.email || !googleUser.email_verified) {
    throw new AppError(401, 'Google debe verificar el correo de la cuenta');
  }

  const tokenConfig = getTokenConfig();
  const emailAddress = googleUser.email.toLowerCase();
  let user = await prisma.user.findUnique({ where: { email: emailAddress }, include: { vet: true } });
  if (user) {
    if (user.status !== 'ACTIVE') throw new AppError(403, 'La cuenta está suspendida');
    return { user: publicUser(user), token: createToken(user, tokenConfig) };
  }
  const name = input.name?.trim() || googleUser.name?.trim();
  if (!name || name.length < 2) throw new AppError(400, 'Google no proporcionó un nombre válido');
  const role = input.mode === 'register' ? input.role : 'CITIZEN';
  const phone = input.mode === 'register' ? input.phone : null;
  const passwordHash = await bcrypt.hash(`${googleUser.sub}:${randomUUID()}`, 12);
  try {
    user = await prisma.user.create({
      data: {
        email: emailAddress,
        passwordHash,
        name,
        phone,
        role,
        ...(role === 'VET' ? {
          vet: {
            create: {
              businessName: input.businessName,
              address: input.address,
              phone,
              ...(input.latitude !== undefined ? {
                location: {
                  create: {
                    latitude: input.latitude,
                    longitude: input.longitude,
                    precision: 'EXACT',
                    address: input.address
                  }
                }
              } : {})
            }
          }
        } : {})
      },
      include: { vet: true }
    });
  } catch (error) {
    if (error.code === 'P2002') {
      user = await prisma.user.findUnique({ where: { email: emailAddress }, include: { vet: true } });
      if (!user) throw error;
    } else {
      throw error;
    }
  }

  if (user.status !== 'ACTIVE') throw new AppError(403, 'La cuenta está suspendida');
  return { user: publicUser(user), token: createToken(user, tokenConfig) };
};
