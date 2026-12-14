import { Router } from 'express';
import * as controller from './plans.controller.js';
import { authenticate, requireRole } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { cancelPlanSchema } from './plans.validation.js';

const router = Router();

router.get('/', controller.listOptions);
router.get('/mine', authenticate, requireRole('VET'), controller.getMine);
router.get('/admin', authenticate, requireRole('ADMIN'), controller.listAllForAdmin);
router.patch('/:id/cancel', authenticate, requireRole('ADMIN'), validate(cancelPlanSchema), controller.cancel);

export default router;
