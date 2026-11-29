import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './config/swagger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import ofertasRoutes from './routes/ofertasRoutes.js';
import postulacionesRoutes from './routes/postulacionesRoutes.js';
import candidatosRoutes from './routes/candidatosRoutes.js';
import solicitudesRoutes from './routes/solicitudesRoutes.js';
import evaluacionesRoutes from './routes/evaluacionesRoutes.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: process.env.FRONTEND_URL || '*',
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'aquachile-psicolaboral-backend', timestamp: new Date().toISOString() });
  });

  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.get('/api-docs.json', (_req, res) => res.json(swaggerSpec));

  app.use('/api/auth', authRoutes);
  app.use('/api/ofertas', ofertasRoutes);
  app.use('/api/postulaciones', postulacionesRoutes);
  app.use('/api/candidatos', candidatosRoutes);
  app.use('/api/solicitudes', solicitudesRoutes);
  app.use('/api/evaluaciones', evaluacionesRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
