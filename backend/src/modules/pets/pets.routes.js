import { Router } from 'express';
import * as controller from './pets.controller.js';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { createPetSchema, updatePetSchema } from '../adoptions/adoptions.validation.js';
import { petQuerySchema } from './pets.validation.js';

const router = Router();

router.get('/', validate(petQuerySchema, 'query'), controller.list);
router.post('/', authenticate, validate(createPetSchema), controller.create);
router.get('/:id', controller.getById);
router.patch('/:id', authenticate, validate(updatePetSchema), controller.update);
router.delete('/:id', authenticate, controller.remove);

export default router;
