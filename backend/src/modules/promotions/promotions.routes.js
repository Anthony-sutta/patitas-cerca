import { Router } from 'express';
import * as controller from './promotions.controller.js';
import { authenticate, requireRole } from '../../middlewares/auth.middleware.js';

const router = Router();

router.get('/', controller.listActive);
router.get('/mine', authenticate, requireRole('VET'), controller.listMine);
router.get('/:id', controller.getById);

export default router;
