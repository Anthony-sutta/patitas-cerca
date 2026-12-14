import { Router } from 'express';
import * as reportController from './reports.controller.js';
import { authenticate, requireRole } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { closeReportSchema, deactivateReportSchema, reportQuerySchema, reportSchema } from './reports.validation.js';

const router = Router();

router.get('/', validate(reportQuerySchema, 'query'), reportController.getAll);
router.get('/mine', authenticate, reportController.getMine);
router.get('/admin', authenticate, requireRole('ADMIN'), reportController.getAdminAll);
router.patch('/admin/:id/deactivate', authenticate, requireRole('ADMIN'), validate(deactivateReportSchema), reportController.deactivate);
router.patch('/admin/:id/reactivate', authenticate, requireRole('ADMIN'), validate(deactivateReportSchema), reportController.reactivate);
router.get('/:id/matches', reportController.getMatches);
router.get('/:id', reportController.getById);
router.post('/', authenticate, validate(reportSchema), reportController.create);
router.put('/:id', authenticate, validate(reportSchema), reportController.update);
router.patch('/:id/close', authenticate, validate(closeReportSchema), reportController.close);
router.delete('/:id', authenticate, reportController.remove);

export default router;
