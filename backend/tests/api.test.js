import request from 'supertest';
import { describe, expect, it, jest } from '@jest/globals';
import { OAuth2Client } from 'google-auth-library';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { googleAuthSchema, registerSchema } from '../src/modules/auth/auth.validation.js';
import { closeReportSchema, deactivateReportSchema, reportSchema } from '../src/modules/reports/reports.validation.js';
import {
  adminWithdrawListingSchema,
  adminReactivateListingSchema,
  createPetSchema,
  reportFalseListingSchema,
  reviewListingReportSchema
} from '../src/modules/adoptions/adoptions.validation.js';
import { calculateMatchScore } from '../src/modules/matches/matches.service.js';
import { updateProductSchema } from '../src/modules/products/products.validation.js';
import { ratingSchema } from '../src/modules/ratings/ratings.validation.js';
import { updateVeterinarianSchema } from '../src/modules/veterinarians/veterinarians.validation.js';
import { cancelPlanSchema } from '../src/modules/plans/plans.validation.js';
import { statusSchema } from '../src/modules/users/users.validation.js';
import { googleAuth, register } from '../src/modules/auth/auth.service.js';
import {
  adminWithdrawListing,
  adminReactivateListing,
  createListing,
  createRequest,
  reportFalseListing,
  reviewListingReport
} from '../src/modules/adoptions/adoptions.service.js';
import { setStatus } from '../src/modules/users/users.service.js';
import {
  deactivate as deactivateReport,
  getAll as listPublicReports,
  purgeExpiredDeactivatedReports,
  reactivate as reactivateReport
} from '../src/modules/reports/reports.service.js';
import { purgeExpiredBlockedListings } from '../src/modules/adoptions/adoptions.service.js';

describe('API smoke tests', () => {
  it('returns the standard response envelope from the health endpoint', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true, message: 'OK', data: null });
  });

  it('publishes the OpenAPI specification', async () => {
    const response = await request(app).get('/api/openapi.json');

    expect(response.status).toBe(200);
    expect(response.body.openapi).toBe('3.0.3');
    expect(response.body.paths['/reports/{id}/close']).toBeDefined();
    expect(response.body.paths['/reports/admin/{id}/deactivate']).toBeDefined();
    expect(response.body.paths['/adoptions/admin/listings/{petId}/withdraw']).toBeDefined();
    expect(response.body.paths['/adoptions/{petId}/reports']).toBeDefined();
  });

  it('validates paired coordinates for veterinarian registration', () => {
    const result = registerSchema.safeParse({
      role: 'VET',
      name: 'Clínica Central',
      email: 'VET@example.com',
      password: 'secure-password',
      phone: '987654321',
      businessName: 'Clínica Central',
      address: 'Cusco',
      latitude: -13.5
    });

    expect(result.success).toBe(false);
  });

  it('normalizes email addresses during registration validation', () => {
    const result = registerSchema.safeParse({
      role: 'CITIZEN',
      name: 'Ana Pérez',
      email: 'ANA@example.com',
      password: 'secure-password',
      phone: '987654321'
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe('ana@example.com');
  });

  it('requires valid report photos and accepts compressed image data URLs', () => {
    const report = {
      tipo: 'perdida',
      especie: 'gato',
      descripcion: 'Mancha blanca en el pecho',
      fecha: '2026-12-01T10:00',
      latitud: -13.5,
      longitud: -71.9
    };

    expect(reportSchema.safeParse({ ...report, fotos: ['data:image/jpeg;base64,YQ=='] }).success).toBe(true);
    expect(reportSchema.safeParse({ ...report, fotos: [] }).success).toBe(false);
    expect(reportSchema.safeParse({ ...report, fotos: ['javascript:alert(1)'] }).success).toBe(false);
  });

  it('validates Google sign-in mode and required Google registration profile fields', () => {
    expect(googleAuthSchema.safeParse({ credential: 'x'.repeat(20), mode: 'login' }).success).toBe(true);
    expect(googleAuthSchema.safeParse({
      credential: 'x'.repeat(20),
      mode: 'register',
      role: 'CITIZEN'
    }).success).toBe(false);
    expect(googleAuthSchema.safeParse({
      credential: 'x'.repeat(20),
      mode: 'register',
      role: 'CITIZEN',
      phone: '987654321'
    }).success).toBe(true);
  });

  it('reports a clear configuration error when Google OAuth is not configured', async () => {
    const originalClientId = process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_ID;
    try {
      await expect(googleAuth({ credential: 'x'.repeat(20), mode: 'login' }))
        .rejects.toMatchObject({ status: 503 });
    } finally {
      if (originalClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
      else process.env.GOOGLE_CLIENT_ID = originalClientId;
    }
  });

  it('creates a citizen account on first Google login without requiring a phone', async () => {
    const originalClientId = process.env.GOOGLE_CLIENT_ID;
    const originalJwtSecret = process.env.JWT_SECRET;
    process.env.GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';
    process.env.JWT_SECRET = 'test-jwt-secret-for-google-login';
    const email = 'first-google-login@example.test';
    const verifyToken = jest.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockImplementation(async () => ({
      getPayload: () => ({ sub: 'google-subject', email, email_verified: true, name: 'Google Citizen' })
    }));
    const findUser = jest.spyOn(prisma.user, 'findUnique').mockResolvedValue(null);
    const createUser = jest.spyOn(prisma.user, 'create').mockResolvedValue({
      id: 987,
      email,
      name: 'Google Citizen',
      phone: null,
      role: 'CITIZEN',
      status: 'ACTIVE',
      vet: null
    });

    try {
      const result = await googleAuth({ credential: 'verified-google-token', mode: 'login' });

      expect(result.user).toMatchObject({ email, name: 'Google Citizen', phone: null, role: 'CITIZEN' });
      expect(result.token).toEqual(expect.any(String));
      expect(createUser).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ email, phone: null, role: 'CITIZEN' })
      }));
    } finally {
      verifyToken.mockRestore();
      findUser.mockRestore();
      createUser.mockRestore();
      if (originalClientId === undefined) delete process.env.GOOGLE_CLIENT_ID;
      else process.env.GOOGLE_CLIENT_ID = originalClientId;
      if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = originalJwtSecret;
    }
  });

  it('requires a phone before publishing or requesting an adoption', async () => {
    const noPhoneUser = { id: 50, role: 'CITIZEN', phone: null };
    const findPet = jest.spyOn(prisma.pet, 'findUnique').mockResolvedValue({
      id: 20,
      publisherId: 60,
      adoptionStatus: 'AVAILABLE'
    });
    const createAdoptionRequest = jest.spyOn(prisma.adoptionRequest, 'create');

    try {
      await expect(createListing({ species: 'gato' }, noPhoneUser)).rejects.toMatchObject({ status: 400 });
      await expect(createRequest(20, { note: null }, noPhoneUser)).rejects.toMatchObject({ status: 400 });
      expect(createAdoptionRequest).not.toHaveBeenCalled();
    } finally {
      findPet.mockRestore();
      createAdoptionRequest.mockRestore();
    }
  });

  it('rejects registration before database writes when JWT configuration is missing', async () => {
    const originalSecret = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    try {
      await expect(register({
        role: 'CITIZEN',
        name: 'Ana Pérez',
        email: 'ana@example.com',
        password: 'secure-password',
        phone: '987654321'
      })).rejects.toMatchObject({ status: 500 });
    } finally {
      if (originalSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = originalSecret;
    }
  });

  it('rejects report writes without authentication', async () => {
    const response = await request(app).post('/api/reports').send({});

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it('requires an allowed reason when closing a report', () => {
    expect(closeReportSchema.safeParse({}).success).toBe(false);
    expect(closeReportSchema.safeParse({ motivo: 'reencuentro' }).success).toBe(true);
  });

  it('requires a meaningful reason to deactivate a report', () => {
    expect(deactivateReportSchema.safeParse({ reason: 'ok' }).success).toBe(false);
    expect(deactivateReportSchema.safeParse({ reason: 'Reporte duplicado' }).success).toBe(true);
  });

  it('requires authentication to access admin reports deactivation and reactivation', async () => {
    const [list, deactivate, reactivate] = await Promise.all([
      request(app).get('/api/reports/admin'),
      request(app).patch('/api/reports/admin/1/deactivate').send({ reason: 'Reporte duplicado' }),
      request(app).patch('/api/reports/admin/1/reactivate').send({ reason: 'Revisión completada' })
    ]);

    expect(list.status).toBe(401);
    expect(deactivate.status).toBe(401);
    expect(reactivate.status).toBe(401);
  });

  it('hides deactivated reports from the public feed', async () => {
    const findMany = jest.spyOn(prisma.report, 'findMany').mockResolvedValue([]);

    try {
      await listPublicReports();

      expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: { isActive: true }
      }));
    } finally {
      findMany.mockRestore();
    }
  });

  it('deactivates an admin report and records the reason atomically', async () => {
    const updatedReport = {
      id: 45,
      type: 'LOST',
      status: 'OPEN',
      description: 'Publicación repetida',
      eventDate: new Date('2026-12-13T12:00:00Z'),
      closeReason: null,
      isActive: false,
      deactivatedAt: new Date('2026-12-13T12:00:00Z'),
      pet: { species: 'perro', breed: null, color: null, size: null, photos: [] },
      location: { latitude: -13.52, longitude: -71.97 },
      creator: { id: 4, name: 'Publicador', email: 'publisher@example.test' }
    };
    const transaction = {
      report: {
        findUnique: jest.fn()
          .mockResolvedValueOnce({ id: 45, isActive: true })
          .mockResolvedValueOnce(updatedReport),
        updateMany: jest.fn().mockResolvedValue({ count: 1 })
      },
      moderationLog: { create: jest.fn().mockResolvedValue({}) }
    };
    const transactionSpy = jest.spyOn(prisma, '$transaction')
      .mockImplementation(async (callback) => callback(transaction));

    try {
      const result = await deactivateReport(45, 'Reporte duplicado', { id: 9 });

      expect(result.activa).toBe(false);
      expect(transaction.report.updateMany).toHaveBeenCalledWith({
        where: { id: 45, isActive: true },
        data: { isActive: false, deactivatedAt: expect.any(Date) }
      });
      expect(transaction.moderationLog.create).toHaveBeenCalledWith({
        data: {
          moderatorId: 9,
          entity: 'Report',
          entityId: 45,
          action: 'DEACTIVATE',
          reason: 'Reporte duplicado'
        }
      });
    } finally {
      transactionSpy.mockRestore();
    }
  });

  it('reactivates a report within 48 hours and records the administrator action', async () => {
    const updatedReport = {
      id: 46,
      type: 'FOUND',
      status: 'OPEN',
      description: 'Reporte válido',
      eventDate: new Date('2026-12-13T12:00:00Z'),
      closeReason: null,
      isActive: true,
      deactivatedAt: null,
      pet: { species: 'gato', breed: null, color: null, size: null, photos: [] },
      location: { latitude: -13.52, longitude: -71.97 },
      creator: { id: 4, name: 'Publicador', email: 'publisher@example.test' }
    };
    const transaction = {
      report: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn().mockResolvedValue(updatedReport)
      },
      moderationLog: { create: jest.fn().mockResolvedValue({}) }
    };
    const transactionSpy = jest.spyOn(prisma, '$transaction')
      .mockImplementation(async (callback) => callback(transaction));

    try {
      const result = await reactivateReport(46, 'Se confirmó que el reporte es válido', { id: 9 });

      expect(result.activa).toBe(true);
      expect(transaction.report.updateMany).toHaveBeenCalledWith({
        where: {
          id: 46,
          isActive: false,
          deactivatedAt: { gt: expect.any(Date) }
        },
        data: { isActive: true, deactivatedAt: null }
      });
      expect(transaction.moderationLog.create).toHaveBeenCalledWith({
        data: {
          moderatorId: 9,
          entity: 'Report',
          entityId: 46,
          action: 'REACTIVATE',
          reason: 'Se confirmó que el reporte es válido'
        }
      });
    } finally {
      transactionSpy.mockRestore();
    }
  });

  it('purges only deactivated reports whose 48-hour retention has elapsed', async () => {
    const now = new Date('2026-12-13T12:00:00Z');
    const cutoff = new Date(now.getTime() - 48 * 60 * 60 * 1000);
    const transaction = {
      report: {
        findMany: jest.fn().mockResolvedValue([{ id: 46 }]),
        findFirst: jest.fn().mockResolvedValue({ petId: 8, locationId: 3 }),
        delete: jest.fn().mockResolvedValue({})
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
      match: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      pet: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
      location: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) }
    };
    const transactionSpy = jest.spyOn(prisma, '$transaction')
      .mockImplementation(async (callback) => callback(transaction));

    try {
      await expect(purgeExpiredDeactivatedReports(now)).resolves.toBe(1);

      expect(transaction.report.findMany).toHaveBeenCalledWith({
        where: { isActive: false, deactivatedAt: { lte: cutoff } },
        select: { id: true }
      });
      expect(transaction.report.delete).toHaveBeenCalledWith({ where: { id: 46 } });
    } finally {
      transactionSpy.mockRestore();
    }
  });

  it('validates administrator reactivation reasons for adoption listings', () => {
    expect(adminReactivateListingSchema.safeParse({ reason: 'ok' }).success).toBe(false);
    expect(adminReactivateListingSchema.safeParse({ reason: 'Revisión completada' }).success).toBe(true);
  });

  it('rejects adoption listings with unpaired coordinates', () => {
    const result = createPetSchema.safeParse({
      species: 'perro',
      latitude: -13.5
    });

    expect(result.success).toBe(false);
  });

  it('requires authentication to publish an adoption listing', async () => {
    const response = await request(app).post('/api/adoptions').send({});

    expect(response.status).toBe(401);
  });

  it('requires authentication to report false adoption listings, review, and reactivate', async () => {
    const [report, queue, decision, reactivate] = await Promise.all([
      request(app).post('/api/adoptions/10/reports').send({ details: 'La publicación ofrece datos falsos' }),
      request(app).get('/api/adoptions/admin/reports'),
      request(app).patch('/api/adoptions/admin/reports/1').send({ decision: 'BLOCK', reason: 'Evidencia verificada' }),
      request(app).patch('/api/adoptions/admin/listings/10/reactivate').send({ reason: 'Revisión completada' })
    ]);

    expect(report.status).toBe(401);
    expect(queue.status).toBe(401);
    expect(decision.status).toBe(401);
    expect(reactivate.status).toBe(401);
  });

  it('validates false-listing details and moderation decisions', () => {
    expect(reportFalseListingSchema.safeParse({ details: 'Falso' }).success).toBe(false);
    expect(reportFalseListingSchema.safeParse({ details: 'La foto no coincide con la mascota' }).success).toBe(true);
    expect(reviewListingReportSchema.safeParse({ decision: 'BLOCK', reason: 'Publicación engañosa' }).success).toBe(true);
    expect(reviewListingReportSchema.safeParse({ decision: 'BLOCK', reason: 'ok' }).success).toBe(false);
  });

  it('requires an administrator session to list or withdraw adoption publications', async () => {
    const [list, withdraw] = await Promise.all([
      request(app).get('/api/adoptions/admin/listings'),
      request(app).patch('/api/adoptions/admin/listings/1/withdraw').send({ reason: 'Motivo válido' })
    ]);

    expect(list.status).toBe(401);
    expect(withdraw.status).toBe(401);
  });

  it('requires a meaningful reason for administrative adoption withdrawals', () => {
    expect(adminWithdrawListingSchema.safeParse({}).success).toBe(false);
    expect(adminWithdrawListingSchema.safeParse({ reason: 'ok' }).success).toBe(false);
    expect(adminWithdrawListingSchema.safeParse({ reason: 'Incumplimiento de las normas' }).success).toBe(true);
  });

  it('withdraws an available adoption and writes its moderation log in the same transaction', async () => {
    const updatedListing = {
      id: 25,
      name: 'Mishi',
      species: 'gato',
      breed: null,
      color: null,
      size: null,
      marks: null,
      description: null,
      adoptionStatus: 'WITHDRAWN',
      createdAt: new Date('2026-01-01T00:00:00Z'),
      location: null,
      publisher: { id: 8, name: 'Ana', email: 'ana@example.test' }
    };
    const transaction = {
      pet: {
        findUnique: jest.fn()
          .mockResolvedValueOnce({ id: 25, adoptionStatus: 'AVAILABLE' })
          .mockResolvedValueOnce(updatedListing),
        updateMany: jest.fn().mockResolvedValue({ count: 1 })
      },
      moderationLog: { create: jest.fn().mockResolvedValue({}) }
    };
    const transactionSpy = jest.spyOn(prisma, '$transaction')
      .mockImplementation(async (callback) => callback(transaction));

    try {
      const result = await adminWithdrawListing(25, 'Publicación incumple las reglas', { id: 3 });

      expect(result.adoptionStatus).toBe('WITHDRAWN');
      expect(transaction.pet.updateMany).toHaveBeenCalledWith({
        where: { id: 25, adoptionStatus: 'AVAILABLE' },
        data: { adoptionStatus: 'WITHDRAWN' }
      });
      expect(transaction.moderationLog.create).toHaveBeenCalledWith({
        data: {
          moderatorId: 3,
          entity: 'Adoption',
          entityId: 25,
          action: 'ADMIN_WITHDRAW',
          reason: 'Publicación incumple las reglas'
        }
      });
    } finally {
      transactionSpy.mockRestore();
    }
  });

  it('hides an adoption listing immediately when a user reports it as false', async () => {
    const report = { id: 31, details: 'La información de contacto es falsa', status: 'PENDING' };
    const transaction = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      pet: {
        findUnique: jest.fn().mockResolvedValue({ id: 25, publisherId: 8, adoptionStatus: 'AVAILABLE' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 })
      },
      adoptionListingReport: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue(report)
      }
    };
    const transactionSpy = jest.spyOn(prisma, '$transaction')
      .mockImplementation(async (callback) => callback(transaction));

    try {
      const result = await reportFalseListing(25, report.details, { id: 3 });

      expect(result).toEqual(report);
      expect(transaction.pet.updateMany).toHaveBeenCalledWith({
        where: { id: 25, adoptionStatus: 'AVAILABLE' },
        data: { adoptionStatus: 'REVIEW_PENDING' }
      });
      expect(transaction.adoptionListingReport.create).toHaveBeenCalledWith({
        data: { petId: 25, reporterId: 3, details: report.details },
        select: { id: true, details: true, status: true, createdAt: true }
      });
    } finally {
      transactionSpy.mockRestore();
    }
  });

  it('blocks a reported false listing and writes the moderator decision atomically', async () => {
    const transaction = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      adoptionListingReport: {
        findUnique: jest.fn()
          .mockResolvedValueOnce({ id: 31, petId: 25, status: 'PENDING' })
          .mockResolvedValueOnce({ id: 31, petId: 25, status: 'PENDING' }),
        updateMany: jest.fn()
          .mockResolvedValueOnce({ count: 1 })
          .mockResolvedValueOnce({ count: 0 }),
        count: jest.fn()
      },
      pet: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn().mockResolvedValue({
          adoptionStatus: 'BLOCKED',
          moderationBlockedAt: new Date('2026-12-13T12:00:00Z')
        })
      },
      moderationLog: { create: jest.fn().mockResolvedValue({}) }
    };
    const transactionSpy = jest.spyOn(prisma, '$transaction')
      .mockImplementation(async (callback) => callback(transaction));

    try {
      const result = await reviewListingReport(
        31,
        { decision: 'BLOCK', reason: 'La publicación contiene información falsa' },
        { id: 9 }
      );

      expect(result).toEqual({
        id: 31,
        decision: 'BLOCK',
        adoptionStatus: 'BLOCKED',
        moderationBlockedAt: expect.any(Date)
      });
      expect(transaction.pet.updateMany).toHaveBeenCalledWith({
        where: { id: 25, adoptionStatus: 'REVIEW_PENDING' },
        data: { adoptionStatus: 'BLOCKED', moderationBlockedAt: expect.any(Date) }
      });
      expect(transaction.moderationLog.create).toHaveBeenCalledWith({
        data: {
          moderatorId: 9,
          entity: 'AdoptionListingReport',
          entityId: 31,
          action: 'BLOCK_FALSE_LISTING',
          reason: 'La publicación contiene información falsa'
        }
      });
    } finally {
      transactionSpy.mockRestore();
    }
  });

  it('reactivates a blocked adoption listing within the retention window', async () => {
    const restoredListing = {
      id: 25,
      name: 'Mishi',
      species: 'gato',
      breed: null,
      color: null,
      size: null,
      marks: null,
      description: null,
      adoptionStatus: 'AVAILABLE',
      moderationBlockedAt: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      location: null,
      publisher: { id: 8, name: 'Ana', email: 'ana@example.test' }
    };
    const transaction = {
      pet: {
        findUnique: jest.fn()
          .mockResolvedValueOnce({
            id: 25,
            adoptionStatus: 'BLOCKED',
            moderationBlockedAt: new Date()
          })
          .mockResolvedValueOnce(restoredListing),
        updateMany: jest.fn().mockResolvedValue({ count: 1 })
      },
      adoptionListingReport: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      moderationLog: { create: jest.fn().mockResolvedValue({}) }
    };
    const transactionSpy = jest.spyOn(prisma, '$transaction')
      .mockImplementation(async (callback) => callback(transaction));

    try {
      const result = await adminReactivateListing(25, 'Se verificó la información', { id: 9 });

      expect(result.adoptionStatus).toBe('AVAILABLE');
      expect(transaction.pet.updateMany).toHaveBeenCalledWith({
        where: {
          id: 25,
          adoptionStatus: 'BLOCKED',
          moderationBlockedAt: { gt: expect.any(Date) }
        },
        data: { adoptionStatus: 'AVAILABLE', moderationBlockedAt: null }
      });
      expect(transaction.adoptionListingReport.updateMany).toHaveBeenCalledWith({
        where: { petId: 25, status: 'CONFIRMED' },
        data: expect.objectContaining({ status: 'DISMISSED', reviewerId: 9 })
      });
    } finally {
      transactionSpy.mockRestore();
    }
  });

  it('removes expired blocked listings while preserving their request and report history', async () => {
    const now = new Date('2026-12-13T12:00:00Z');
    const cutoff = new Date(now.getTime() - 48 * 60 * 60 * 1000);
    const transaction = {
      pet: {
        findMany: jest.fn().mockResolvedValue([{ id: 25 }]),
        findFirst: jest.fn().mockResolvedValue({ id: 25, locationId: null }),
        delete: jest.fn(),
        update: jest.fn().mockResolvedValue({})
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
      adoptionRequest: { count: jest.fn().mockResolvedValue(1) },
      adoptionListingReport: { count: jest.fn().mockResolvedValue(1) },
      report: { count: jest.fn().mockResolvedValue(0) },
      location: { deleteMany: jest.fn() }
    };
    const transactionSpy = jest.spyOn(prisma, '$transaction')
      .mockImplementation(async (callback) => callback(transaction));

    try {
      await expect(purgeExpiredBlockedListings(now)).resolves.toBe(1);

      expect(transaction.pet.findMany).toHaveBeenCalledWith({
        where: { adoptionStatus: 'BLOCKED', moderationBlockedAt: { lte: cutoff } },
        select: { id: true }
      });
      expect(transaction.pet.update).toHaveBeenCalledWith({
        where: { id: 25 },
        data: { adoptionStatus: null, moderationBlockedAt: null }
      });
      expect(transaction.pet.delete).not.toHaveBeenCalled();
      expect(transaction.location.deleteMany).not.toHaveBeenCalled();
      expect(transaction.adoptionRequest.count).toHaveBeenCalledWith({ where: { petId: 25 } });
      expect(transaction.adoptionListingReport.count).toHaveBeenCalledWith({ where: { petId: 25 } });
    } finally {
      transactionSpy.mockRestore();
    }
  });

  it('deletes an expired blocked listing when it has no related history', async () => {
    const now = new Date('2026-12-13T12:00:00Z');
    const transaction = {
      pet: {
        findMany: jest.fn().mockResolvedValue([{ id: 25 }]),
        findFirst: jest.fn().mockResolvedValue({ id: 25, locationId: 11 }),
        delete: jest.fn().mockResolvedValue({}),
        update: jest.fn()
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
      adoptionRequest: { count: jest.fn().mockResolvedValue(0) },
      adoptionListingReport: { count: jest.fn().mockResolvedValue(0) },
      report: { count: jest.fn().mockResolvedValue(0) },
      location: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) }
    };
    const transactionSpy = jest.spyOn(prisma, '$transaction')
      .mockImplementation(async (callback) => callback(transaction));

    try {
      await expect(purgeExpiredBlockedListings(now)).resolves.toBe(1);

      expect(transaction.pet.delete).toHaveBeenCalledWith({ where: { id: 25 } });
      expect(transaction.pet.update).not.toHaveBeenCalled();
      expect(transaction.location.deleteMany).toHaveBeenCalledWith({
        where: {
          id: 11,
          reports: { none: {} },
          pets: { none: {} },
          vets: { none: {} }
        }
      });
    } finally {
      transactionSpy.mockRestore();
    }
  });

  it('restores a listing after its final pending report is dismissed', async () => {
    const transaction = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      adoptionListingReport: {
        findUnique: jest.fn()
          .mockResolvedValueOnce({ id: 31, petId: 25, status: 'PENDING' })
          .mockResolvedValueOnce({ id: 31, petId: 25, status: 'PENDING' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn().mockResolvedValue(0)
      },
      pet: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn().mockResolvedValue({ adoptionStatus: 'AVAILABLE' })
      },
      moderationLog: { create: jest.fn().mockResolvedValue({}) }
    };
    const transactionSpy = jest.spyOn(prisma, '$transaction')
      .mockImplementation(async (callback) => callback(transaction));

    try {
      const result = await reviewListingReport(
        31,
        { decision: 'DISMISS', reason: 'La denuncia no tiene evidencia suficiente' },
        { id: 9 }
      );

      expect(result.adoptionStatus).toBe('AVAILABLE');
      expect(transaction.pet.updateMany).toHaveBeenCalledWith({
        where: { id: 25, adoptionStatus: 'REVIEW_PENDING' },
        data: { adoptionStatus: 'AVAILABLE' }
      });
    } finally {
      transactionSpy.mockRestore();
    }
  });

  it('keeps a listing hidden while another pending report remains', async () => {
    const transaction = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      adoptionListingReport: {
        findUnique: jest.fn()
          .mockResolvedValueOnce({ id: 31, petId: 25, status: 'PENDING' })
          .mockResolvedValueOnce({ id: 31, petId: 25, status: 'PENDING' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn().mockResolvedValue(1)
      },
      pet: {
        updateMany: jest.fn(),
        findUnique: jest.fn().mockResolvedValue({ adoptionStatus: 'REVIEW_PENDING' })
      },
      moderationLog: { create: jest.fn().mockResolvedValue({}) }
    };
    const transactionSpy = jest.spyOn(prisma, '$transaction')
      .mockImplementation(async (callback) => callback(transaction));

    try {
      const result = await reviewListingReport(
        31,
        { decision: 'DISMISS', reason: 'La denuncia no tiene evidencia suficiente' },
        { id: 9 }
      );

      expect(result.adoptionStatus).toBe('REVIEW_PENDING');
      expect(transaction.pet.updateMany).not.toHaveBeenCalled();
    } finally {
      transactionSpy.mockRestore();
    }
  });

  it('protects role dashboards and personal report lists from anonymous access', async () => {
    const [reports, veterinarian, adminPlans] = await Promise.all([
      request(app).get('/api/reports/mine'),
      request(app).get('/api/veterinarians/mine'),
      request(app).get('/api/plans/admin')
    ]);

    expect(reports.status).toBe(401);
    expect(veterinarian.status).toBe(401);
    expect(adminPlans.status).toBe(401);
  });

  it('requires paired coordinates when editing a veterinarian location', () => {
    expect(updateVeterinarianSchema.safeParse({ businessName: 'Vet Cusco' }).success).toBe(true);
    expect(updateVeterinarianSchema.safeParse({ latitude: -13.5 }).success).toBe(false);
    expect(updateVeterinarianSchema.safeParse({ latitude: -13.5, longitude: -71.9 }).success).toBe(true);
  });

  it('requires reasons for account status changes and plan cancellations', () => {
    expect(statusSchema.safeParse({ status: 'SUSPENDED' }).success).toBe(false);
    expect(statusSchema.safeParse({ status: 'SUSPENDED', reason: 'Incumplimiento' }).success).toBe(true);
    expect(cancelPlanSchema.safeParse({ reason: 'Fin de contrato' }).success).toBe(true);
    expect(cancelPlanSchema.safeParse({ reason: 'ok' }).success).toBe(false);
  });

  it('updates another account and records the administrative reason atomically', async () => {
    const transaction = {
      user: {
        findUnique: jest.fn().mockResolvedValue({ id: 21 }),
        update: jest.fn().mockResolvedValue({ id: 21, status: 'SUSPENDED' })
      },
      moderationLog: { create: jest.fn().mockResolvedValue({}) }
    };
    const transactionSpy = jest.spyOn(prisma, '$transaction')
      .mockImplementation(async (callback) => callback(transaction));

    try {
      const result = await setStatus(21, 'SUSPENDED', { id: 3 }, 'Cuenta reportada por abuso');

      expect(result.status).toBe('SUSPENDED');
      expect(transaction.moderationLog.create).toHaveBeenCalledWith({
        data: {
          moderatorId: 3,
          entity: 'User',
          entityId: 21,
          action: 'SUSPEND',
          reason: 'Cuenta reportada por abuso'
        }
      });
    } finally {
      transactionSpy.mockRestore();
    }
  });

  it('prevents an administrator from suspending their own account', async () => {
    const transaction = {
      user: {
        findUnique: jest.fn().mockResolvedValue({ id: 3 }),
        update: jest.fn()
      },
      moderationLog: { create: jest.fn() }
    };
    const transactionSpy = jest.spyOn(prisma, '$transaction')
      .mockImplementation(async (callback) => callback(transaction));

    try {
      await expect(setStatus(3, 'SUSPENDED', { id: 3 }, 'Motivo válido'))
        .rejects.toMatchObject({ status: 409 });
      expect(transaction.user.update).not.toHaveBeenCalled();
      expect(transaction.moderationLog.create).not.toHaveBeenCalled();
    } finally {
      transactionSpy.mockRestore();
    }
  });

  it('scores matching species, location, and event dates', () => {
    const lost = {
      pet: { species: 'Perro', breed: 'Mestizo', color: 'Marrón', size: 'Mediano' },
      eventDate: new Date('2026-12-01T00:00:00Z'),
      location: { latitude: -13.52, longitude: -71.97 }
    };
    const found = {
      pet: { species: 'perro', breed: 'Mestizo', color: 'Marrón', size: 'Mediano' },
      eventDate: new Date('2026-12-02T00:00:00Z'),
      location: { latitude: -13.52, longitude: -71.97 }
    };
    const otherSpecies = { ...found, pet: { ...found.pet, species: 'gato' } };

    expect(calculateMatchScore(lost, found)).toBeGreaterThanOrEqual(0.9);
    expect(calculateMatchScore(lost, otherSpecies)).toBe(0);
  });

  it('does not replace product photos when they are omitted from an update', () => {
    const result = updateProductSchema.safeParse({ name: 'Alimento premium' });

    expect(result.success).toBe(true);
    if (result.success) expect(result.data.photoUrls).toBeUndefined();
  });

  it('limits product ratings to integer scores from one through five', () => {
    expect(ratingSchema.safeParse({ score: 1 }).success).toBe(true);
    expect(ratingSchema.safeParse({ score: 5 }).success).toBe(true);
    expect(ratingSchema.safeParse({ score: 6 }).success).toBe(false);
    expect(ratingSchema.safeParse({ score: 3.5 }).success).toBe(false);
  });
});
