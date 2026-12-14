import app from './app.js';
import { scheduleExpirationJob } from './jobs/expiration.job.js';

const PORT = process.env.PORT || 3000;

scheduleExpirationJob();
app.listen(PORT, () => {
  console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
});
