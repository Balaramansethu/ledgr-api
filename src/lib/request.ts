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

/**
 * Parse an optional numeric query param, e.g. `?minAmount=10`. Throws a 400
 * when the param is present but not a valid number.
 */
export function getNumberParam(req: Request, name: string): number | null {
  const raw = req.query[name] as string | undefined;
  if (raw === undefined || raw === '') return null;
  const trimmed = raw.trim();
  const n = Number(trimmed);
  if (trimmed === '' || !Number.isFinite(n)) throw ApiError.badRequest(`${name} must be a number`);
  return n;
}

/**
 * Pagination from `?page=&pageSize=`. Returns `null` when `page` is absent so
 * callers that never asked for pages keep getting the whole list, as before.
 */
export function getPageParams(req: Request): { page: number; pageSize: number } | null {
  const rawPage = req.query.page as string | undefined;
  if (rawPage === undefined) return null;
  const page = Math.max(1, Math.trunc(Number(rawPage)) || 1);
  const rawSize = req.query.pageSize as string | undefined;
  const pageSize = Math.min(100, Math.max(1, Math.trunc(Number(rawSize)) || 20));
  return { page, pageSize };
}
