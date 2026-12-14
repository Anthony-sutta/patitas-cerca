import { Router } from 'express';
import * as controller from './ratings.controller.js';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { ratingSchema } from './ratings.validation.js';

const router = Router();

router.get('/:productId', controller.listByProduct);
router.post('/:productId', authenticate, validate(ratingSchema), controller.createOrUpdate);
router.delete('/:productId', authenticate, controller.remove);

export default router;
