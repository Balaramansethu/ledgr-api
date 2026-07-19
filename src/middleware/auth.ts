import type { NextFunction, Request, Response } from 'express';
import { COOKIE_NAME } from '../config/env';
import { verifyToken } from '../lib/jwt';
import { ApiError } from '../lib/errors';

/** Require a valid session cookie; attaches `req.userId`. */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    next(ApiError.unauthorized());
    return;
  }
  try {
    const payload = verifyToken(token);
    req.userId = payload.sub;
    next();
  } catch {
    next(ApiError.unauthorized('Session expired'));
  }
}

/** Read `req.userId` inside a protected handler (guaranteed present after requireAuth). */
export function userId(req: Request): string {
  if (!req.userId) throw ApiError.unauthorized();
  return req.userId;
}
