import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError';
import { env } from '../config/env';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }

  if (err && typeof err === 'object') {
    const record = err as { code?: number; name?: string; keyPattern?: Record<string, number> };
    if (record.code === 11000) {
      const field = record.keyPattern ? Object.keys(record.keyPattern)[0] : 'field';
      res.status(409).json({ error: `Duplicate value for ${field}` });
      return;
    }
    if (record.name === 'CastError') {
      res.status(400).json({ error: 'Invalid resource ID' });
      return;
    }
  }

  console.error('Unhandled error:', err);
  res.status(500).json({
    error: env.isProd ? 'Internal server error' : err instanceof Error ? err.message : 'Internal server error',
  });
}
