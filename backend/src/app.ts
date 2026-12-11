import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pool } from './db';
import { asyncHandler, errorHandler, AppError } from './middleware/errorHandler';
import equipmentRouter from './routes/equipment';
import authRouter from './routes/auth';
import membershipsRouter from './routes/memberships';
import publicDiscoveryRouter from './routes/publicDiscovery';
import { configuredOrigins } from './middleware/origin';

const app = express();
// Trust one reverse-proxy hop (Render) so express-rate-limit identifies client IPs without permissive trust.
app.set('trust proxy', 1);

const allowedOrigins = configuredOrigins();

app.use(helmet());
app.use(
  cors({
    credentials: true,
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin.replace(/\/+$/, ''))) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
  }),
);
app.use(express.json());

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.get('/ready', async (_req, res) => {
  try {
    await pool.execute('SELECT 1');
    res.status(200).json({ status: 'ready', database: 'connected' });
  } catch {
    res.status(503).json({ status: 'not_ready', database: 'unavailable' });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/memberships', membershipsRouter);
app.use('/api/equipment', equipmentRouter);
app.use('/api/public', publicDiscoveryRouter);

app.use((_req, _res, next) => {
  next(new AppError('NOT_FOUND', 404, 'Route not found.'));
});

app.use(errorHandler);

export { app };
export default app;
