import { Router } from 'express';
import * as controller from './users.controller.js';
import { authenticate, requireRole } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { profileSchema, statusSchema } from './users.validation.js';

const router = Router();

router.get('/', authenticate, requireRole('ADMIN'), controller.list);
router.get('/me', authenticate, controller.getMe);
router.patch('/me', authenticate, validate(profileSchema), controller.updateMe);
router.get('/:id', authenticate, requireRole('ADMIN'), controller.getById);
router.patch('/:id/status', authenticate, requireRole('MODERATOR', 'ADMIN'), validate(statusSchema), controller.setStatus);
router.delete('/:id', authenticate, requireRole('ADMIN'), controller.deactivate);

export default router;
