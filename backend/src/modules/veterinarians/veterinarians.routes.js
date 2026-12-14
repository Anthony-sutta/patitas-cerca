import { Router } from 'express';
import * as controller from './veterinarians.controller.js';
import { authenticate, requireRole } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { updateVeterinarianSchema, veterinarianQuerySchema } from './veterinarians.validation.js';

const router = Router();

router.get('/', validate(veterinarianQuerySchema, 'query'), controller.list);
router.get('/mine', authenticate, requireRole('VET'), controller.getMine);
router.patch('/mine', authenticate, requireRole('VET'), validate(updateVeterinarianSchema), controller.updateMine);
router.get('/:id', controller.getById);

export default router;
