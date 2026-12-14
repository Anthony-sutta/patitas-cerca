import { Router } from 'express';
import * as controller from './locations.controller.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { nearbySchema } from './locations.validation.js';

const router = Router();

router.get('/nearby', validate(nearbySchema, 'query'), controller.findNearby);

export default router;
