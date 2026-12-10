import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pool } from './db';
import { asyncHandler, errorHandler, AppError } from './middleware/errorHandler';
import equipmentRouter from './routes/equipment';

const app = express();

const configuredOrigins = (process.env.CLIENT_URL ?? '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOrigins = new Set(configuredOrigins);
if (process.env.NODE_ENV === 'development') {
  allowedOrigins.add('http://localhost:3000');
}

app.use(helmet());
app.use(
  cors({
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

app.get(
  '/health',
  asyncHandler(async (_req, res) => {
    await pool.execute('SELECT 1');
    res.status(200).json({ status: 'ok' });
  }),
);

app.use('/api/equipment', equipmentRouter);

app.use((_req, _res, next) => {
  next(new AppError('NOT_FOUND', 404, 'Route not found.'));
});

app.use(errorHandler);

export { app };
export default app;
