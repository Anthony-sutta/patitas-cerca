import { Router } from 'express';
import * as controller from './moderation.controller.js';
import { authenticate, requireRole } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { logQuerySchema, vetReviewSchema } from './moderation.validation.js';

const router = Router();

router.use(authenticate, requireRole('MODERATOR', 'ADMIN'));
router.get('/veterinarians/pending', controller.listPendingVeterinarians);
router.patch('/veterinarians/:id', validate(vetReviewSchema), controller.reviewVeterinarian);
router.get('/logs', validate(logQuerySchema, 'query'), controller.listLogs);

export default router;
