import cron from 'node-cron';
import { prisma } from '../config/prisma.js';
import { purgeExpiredDeactivatedReports } from '../modules/reports/reports.service.js';
import { purgeExpiredBlockedListings } from '../modules/adoptions/adoptions.service.js';

const expireSubscriptionsAndPromotions = async () => {
  const now = new Date();
  await prisma.$transaction([
    prisma.promotion.updateMany({
      where: { status: 'ACTIVE', endsAt: { lte: now } },
      data: { status: 'EXPIRED' }
    }),
    prisma.plan.updateMany({
      where: { active: true, endsAt: { lte: now } },
      data: { active: false }
    })
  ]);
};

const runExpirationTask = () => expireSubscriptionsAndPromotions().catch((error) => {
  console.error('Falló la tarea de vencimiento de planes y promociones', error);
});

const purgeExpiredModeratedContent = async () => {
  const [reports, listings] = await Promise.all([
    purgeExpiredDeactivatedReports(),
    purgeExpiredBlockedListings()
  ]);
  if (reports > 0 || listings > 0) {
    console.log(`Limpieza de moderación: ${reports} reportes y ${listings} publicaciones eliminados`);
  }
};

const runModeratedContentCleanup = () => purgeExpiredModeratedContent().catch((error) => {
  console.error('Falló la limpieza de reportes y publicaciones moderados', error);
});

export const scheduleExpirationJob = () => {
  runExpirationTask();
  runModeratedContentCleanup();
  return [
    cron.schedule('0 0 * * *', runExpirationTask, { timezone: 'America/Lima' }),
    cron.schedule('*/15 * * * *', runModeratedContentCleanup, { timezone: 'America/Lima' })
  ];
};
