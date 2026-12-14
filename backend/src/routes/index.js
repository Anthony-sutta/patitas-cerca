import { Router } from 'express';
import authRoutes from '../modules/auth/auth.routes.js';
import usersRoutes from '../modules/users/users.routes.js';
import petsRoutes from '../modules/pets/pets.routes.js';
import reportsRoutes from '../modules/reports/reports.routes.js';
import matchesRoutes from '../modules/matches/matches.routes.js';
import adoptionsRoutes from '../modules/adoptions/adoptions.routes.js';
import veterinariansRoutes from '../modules/veterinarians/veterinarians.routes.js';
import productsRoutes from '../modules/products/products.routes.js';
import plansRoutes from '../modules/plans/plans.routes.js';
import promotionsRoutes from '../modules/promotions/promotions.routes.js';
import ratingsRoutes from '../modules/ratings/ratings.routes.js';
import notificationsRoutes from '../modules/notifications/notifications.routes.js';
import moderationRoutes from '../modules/moderation/moderation.routes.js';
import paymentsRoutes from '../modules/payments/payments.routes.js';
import locationsRoutes from '../modules/locations/locations.routes.js';

const router = Router();

router.get('/health', (req, res) => {
  res.json({ success: true, message: 'OK', data: null });
});

router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/pets', petsRoutes);
router.use('/reports', reportsRoutes);
router.use('/matches', matchesRoutes);
router.use('/adoptions', adoptionsRoutes);
router.use('/veterinarians', veterinariansRoutes);
router.use('/products', productsRoutes);
router.use('/plans', plansRoutes);
router.use('/promotions', promotionsRoutes);
router.use('/ratings', ratingsRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/moderation', moderationRoutes);
router.use('/payments', paymentsRoutes);
router.use('/locations', locationsRoutes);

export default router;
