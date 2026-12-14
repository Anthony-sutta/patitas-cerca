import { Router } from 'express';
import * as controller from './matches.controller.js';
import { authenticate, requireRole } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { matchQuerySchema, matchReviewSchema } from './matches.validation.js';

const router = Router();

router.get('/', validate(matchQuerySchema, 'query'), controller.list);
router.patch('/:id/review', authenticate, requireRole('MODERATOR', 'ADMIN'), validate(matchReviewSchema), controller.review);
router.get('/:id', controller.getById);

export default router;
