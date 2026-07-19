import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { ApiError } from '../lib/errors';

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: 'Route not found' });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ApiError) {
    res.status(err.status).json({ error: err.message, details: err.details });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({ error: 'Validation failed', details: err.flatten() });
    return;
  }
  // Mongoose duplicate key
  const e = err as { code?: number; message?: string };
  if (e?.code === 11000) {
    res.status(409).json({ error: 'That already exists' });
    return;
  }

  if (!env.isProd) {
    // eslint-disable-next-line no-console
    console.error(err);
  }
  res.status(500).json({ error: 'Something went wrong' });
}
