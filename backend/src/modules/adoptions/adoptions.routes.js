import { Router } from 'express';
import * as controller from './adoptions.controller.js';
import { authenticate, requireRole } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import {
  adoptionQuerySchema,
  adoptionRequestSchema,
  adminReactivateListingSchema,
  adminWithdrawListingSchema,
  createPetSchema,
  requestDecisionSchema,
  reportFalseListingSchema,
  reviewListingReportSchema,
  updatePetSchema
} from './adoptions.validation.js';

const router = Router();

router.get('/', validate(adoptionQuerySchema, 'query'), controller.listAvailable);
router.get('/requests/me', authenticate, controller.listMyRequests);
router.get('/mine', authenticate, controller.listMine);
router.get('/admin/listings', authenticate, requireRole('ADMIN'), controller.listAllForAdmin);
router.get('/admin/reports', authenticate, requireRole('MODERATOR', 'ADMIN'), controller.listPendingListingReports);
router.patch(
  '/admin/reports/:reportId',
  authenticate,
  requireRole('MODERATOR', 'ADMIN'),
  validate(reviewListingReportSchema),
  controller.reviewListingReport
);
router.patch(
  '/admin/listings/:petId/withdraw',
  authenticate,
  requireRole('ADMIN'),
  validate(adminWithdrawListingSchema),
  controller.adminWithdrawListing
);
router.patch(
  '/admin/listings/:petId/reactivate',
  authenticate,
  requireRole('ADMIN'),
  validate(adminReactivateListingSchema),
  controller.adminReactivateListing
);
router.post('/', authenticate, validate(createPetSchema), controller.createListing);
router.post('/:petId/reports', authenticate, validate(reportFalseListingSchema), controller.reportFalseListing);
router.get('/:petId/requests', authenticate, controller.listPetRequests);
router.post('/:petId/requests', authenticate, requireRole('CITIZEN'), validate(adoptionRequestSchema), controller.createRequest);
router.patch('/requests/:requestId', authenticate, validate(requestDecisionSchema), controller.decideRequest);
router.patch('/:petId', authenticate, validate(updatePetSchema), controller.updateListing);
router.delete('/:petId', authenticate, controller.withdrawListing);
router.get('/:petId', controller.getListing);

export default router;
