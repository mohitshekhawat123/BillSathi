import { randomUUID } from 'node:crypto';
import express, { type ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { ApiError, db } from './core';
import { auth, privateRoutes } from './auth';
import { bills } from './bills';
import { ProviderError } from './providers/bbps/types';

export const app = express();
app.use((req, res, next) => {
  const requestId = res.locals.requestId = randomUUID();
  res.set('X-Request-Id', requestId).set('Cache-Control', 'no-store');
  res.on('finish', () => console.log(JSON.stringify({ requestId, method: req.method, status: res.statusCode })));
  next();
});
app.use(helmet());
app.use(cors({ origin: (process.env.CORS_ORIGINS ?? '').split(',').map(s => s.trim()).filter(Boolean) }));
app.use(express.json({ limit: '12kb' }));
app.get('/health', (_, res) => { res.json({ ok: true }); });
app.get('/ready', async (_, res) => {
  try { await db.$queryRaw`SELECT 1`; }
  catch { throw new ApiError(503, 'DATABASE_UNAVAILABLE'); }
  res.json({ ok: true });
});

const limit = (max: number, device = false) => rateLimit({
  windowMs: 60000, limit: max, standardHeaders: true, legacyHeaders: false,
  ...(device && { keyGenerator: (_req, res) => res.locals.actor.deviceId }),
  handler: (_, __, next) => next(new ApiError(429, 'RATE_LIMITED')),
});
app.use('/v1/households/enroll', limit(10));
app.use('/v1/auth', limit(40));
app.use('/v1', auth, privateRoutes, limit(120), limit(60, true), bills);
app.use(() => { throw new ApiError(404, 'NOT_FOUND'); });

const errors: ErrorRequestHandler = (err, _, res, _next) => {
  let error = new ApiError(500, 'INTERNAL_ERROR');
  if (err instanceof ApiError) error = err;
  else if (err instanceof ZodError || err.type === 'entity.parse.failed') error = new ApiError(400, 'INVALID_REQUEST');
  else if (err.type === 'entity.too.large') error = new ApiError(413, 'BODY_TOO_LARGE');
  else if (err instanceof ProviderError) error = new ApiError(422, err.message);
  else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2025') error = new ApiError(404, 'NOT_FOUND');
    if (err.code === 'P2002') error = new ApiError(409, 'ALREADY_LINKED');
  }
  res.status(error.status).json({ error: { code: error.message, requestId: res.locals.requestId } });
};
app.use(errors);
