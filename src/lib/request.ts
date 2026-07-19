import type { Request } from 'express';
import { Types } from 'mongoose';
import { ApiError } from './errors';

/** Read a route param that must be a valid ObjectId, else 404. */
export function requireId(req: Request, name = 'id'): string {
  const value = req.params[name];
  if (!value || !Types.ObjectId.isValid(value)) throw ApiError.notFound();
  return value;
}

/**
 * Client timezone offset in minutes (`Date.prototype.getTimezoneOffset()`),
 * read from `?tzOffset=` or the `x-tz-offset` header. Defaults to 0 (UTC).
 */
export function getTzOffset(req: Request): number {
  const raw = (req.query.tzOffset as string | undefined) ?? req.header('x-tz-offset');
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

/** Parse a required ISO date query param. */
export function getDateParam(req: Request, name: string): Date | null {
  const raw = req.query[name] as string | undefined;
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}
