import * as service from './adoptions.service.js';
import { AppError } from '../../utils/errors.js';

const parseId = (value, label) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) throw new AppError(400, `${label} no válido`);
  return id;
};

const handle = (operation) => async (req, res, next) => {
  try {
    const result = await operation(req);
    return res.status(result.status ?? 200).json({
      success: true,
      message: result.message,
      data: result.data ?? null
    });
  } catch (error) {
    return next(error);
  }
};

export const listAvailable = handle(async (req) => ({
  message: 'Mascotas disponibles para adopción',
  data: await service.listAvailable(req.validated)
}));

export const listMine = handle(async (req) => ({
  message: 'Mis publicaciones de adopción',
  data: await service.listMine(req.user.id)
}));

export const listAllForAdmin = handle(async () => ({
  message: 'Publicaciones de adopción',
  data: await service.listAllForAdmin()
}));

export const adminWithdrawListing = handle(async (req) => ({
  message: 'Publicación retirada y acción registrada',
  data: await service.adminWithdrawListing(
    parseId(req.params.petId, 'Identificador'),
    req.validated.reason,
    req.user
  )
}));

export const adminReactivateListing = handle(async (req) => ({
  message: 'Publicación reactivada dentro del plazo de conservación',
  data: await service.adminReactivateListing(
    parseId(req.params.petId, 'Identificador'),
    req.validated.reason,
    req.user
  )
}));

export const reportFalseListing = handle(async (req) => ({
  status: 201,
  message: 'Denuncia enviada; la publicación fue ocultada mientras se revisa',
  data: await service.reportFalseListing(
    parseId(req.params.petId, 'Identificador'),
    req.validated.details,
    req.user
  )
}));

export const listPendingListingReports = handle(async () => ({
  message: 'Denuncias de publicaciones de adopción pendientes',
  data: await service.listPendingListingReports()
}));

export const reviewListingReport = handle(async (req) => ({
  message: req.validated.decision === 'BLOCK'
    ? 'Publicación bloqueada por moderación'
    : 'Denuncia descartada',
  data: await service.reviewListingReport(
    parseId(req.params.reportId, 'Identificador'),
    req.validated,
    req.user
  )
}));

export const getListing = handle(async (req) => ({
  message: 'Publicación de adopción',
  data: await service.getListing(parseId(req.params.petId, 'Identificador'))
}));

export const createListing = handle(async (req) => ({
  status: 201,
  message: 'Mascota publicada para adopción',
  data: await service.createListing(req.validated, req.user)
}));

export const updateListing = handle(async (req) => ({
  message: 'Publicación actualizada',
  data: await service.updateListing(parseId(req.params.petId, 'Identificador'), req.validated, req.user)
}));

export const withdrawListing = handle(async (req) => {
  await service.withdrawListing(parseId(req.params.petId, 'Identificador'), req.user);
  return { message: 'Publicación retirada', data: null };
});

export const createRequest = handle(async (req) => ({
  status: 201,
  message: 'Solicitud de adopción enviada',
  data: await service.createRequest(
    parseId(req.params.petId, 'Identificador'),
    req.validated,
    req.user
  )
}));

export const listPetRequests = handle(async (req) => ({
  message: 'Solicitudes de adopción',
  data: await service.listPetRequests(parseId(req.params.petId, 'Identificador'), req.user)
}));

export const listMyRequests = handle(async (req) => ({
  message: 'Mis solicitudes de adopción',
  data: await service.listMyRequests(req.user.id)
}));

export const decideRequest = handle(async (req) => ({
  message: req.validated.decision === 'APPROVE'
    ? 'Solicitud aprobada'
    : 'Solicitud rechazada',
  data: await service.decideRequest(
    parseId(req.params.requestId, 'Identificador'),
    req.validated.decision,
    req.user
  )
}));
