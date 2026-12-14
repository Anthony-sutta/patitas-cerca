import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import swaggerUi from 'swagger-ui-express';
import routes from './routes/index.js';
import { notFound, errorHandler } from './middlewares/error.middleware.js';
import { AppError } from './utils/errors.js';
import { openapi } from './config/openapi.js';

dotenv.config();

const app = express();
const allowedOrigins = (process.env.CORS_ORIGIN ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Middlewares
app.use(cors({
  origin(origin, callback) {
    const developmentAllowsAnyOrigin = process.env.NODE_ENV !== 'production' && allowedOrigins.length === 0;
    if (!origin || developmentAllowsAnyOrigin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new AppError(403, 'Origen no autorizado'));
  }
}));
app.use(express.json({ limit: '3mb' }));

// Ruta principal
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'API de Patitas Cerca funcionando',
    data: null
  });
});

// Registrar rutas de la API
app.get('/api/openapi.json', (req, res) => res.json(openapi));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi));
app.use('/api', routes);

// Manejo de errores (siempre al final)
app.use(notFound);
app.use(errorHandler);

export default app;
