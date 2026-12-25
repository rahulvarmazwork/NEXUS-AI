import express from 'express';
import cookieParser from 'cookie-parser';
import { securityHeadersMiddleware } from './middleware/securityHeaders.ts';
import { mountAuthRoutes } from './routes/authRoutes.ts';
import { mountAccountRoutes } from './routes/accountRoutes.ts';
import { mountWorkspaceRoutes } from './routes/workspaceRoutes.ts';
import { mountAdminRoutes } from './routes/adminRoutes.ts';
import { mountHealthRoutes } from './routes/healthRoutes.ts';
import { mountAiRoutes } from './routes/aiRoutes.ts';

export function createApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(securityHeadersMiddleware);
  app.use(express.json({ limit: '16mb' }));
  app.use(cookieParser());

  mountAuthRoutes(app);
  mountAccountRoutes(app);
  mountWorkspaceRoutes(app);
  mountAdminRoutes(app);
  mountHealthRoutes(app);
  mountAiRoutes(app);

  return app;
}
