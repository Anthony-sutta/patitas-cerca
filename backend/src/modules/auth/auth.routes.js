import { Router } from 'express';
import * as controller from './auth.controller.js';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { googleAuthSchema, loginSchema, registerSchema } from './auth.validation.js';
import { rateLimit } from 'express-rate-limit';

const router = Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Demasiados intentos; inténtalo nuevamente más tarde',
    data: null
  }
});

router.get('/', controller.getStatus);
router.post('/register', authLimiter, validate(registerSchema), controller.register);
router.post('/login', authLimiter, validate(loginSchema), controller.login);
router.post('/google', authLimiter, validate(googleAuthSchema), controller.googleAuth);
router.post('/logout', authenticate, controller.logout);

export default router;
