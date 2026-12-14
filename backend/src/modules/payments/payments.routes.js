import { Router } from 'express';
import * as controller from './payments.controller.js';
import { authenticate, requireRole } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import {
  paymentReviewSchema,
  planPaymentSchema,
  promotionPaymentSchema
} from './payments.validation.js';

const router = Router();

router.get('/mine', authenticate, controller.listMine);
router.get('/pending', authenticate, requireRole('MODERATOR', 'ADMIN'), controller.listPending);
router.post('/plans', authenticate, requireRole('VET'), validate(planPaymentSchema), controller.createPlanPayment);
router.post('/promotions', authenticate, requireRole('VET'), validate(promotionPaymentSchema), controller.createPromotionPayment);
router.patch('/:id/review', authenticate, requireRole('MODERATOR', 'ADMIN'), validate(paymentReviewSchema), controller.review);
router.get('/:id', authenticate, controller.getById);

export default router;
