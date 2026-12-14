import { Router } from 'express';
import * as controller from './products.controller.js';
import { authenticate, requireRole } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import {
  createProductSchema,
  productQuerySchema,
  updateProductSchema
} from './products.validation.js';

const router = Router();

router.get('/', validate(productQuerySchema, 'query'), controller.list);
router.get('/quota', authenticate, requireRole('VET'), controller.getQuota);
router.get('/mine', authenticate, requireRole('VET'), controller.listMine);
router.post('/', authenticate, requireRole('VET'), validate(createProductSchema), controller.create);
router.get('/:id', controller.getById);
router.patch('/:id', authenticate, requireRole('VET'), validate(updateProductSchema), controller.update);
router.delete('/:id', authenticate, requireRole('VET'), controller.deactivate);

export default router;
