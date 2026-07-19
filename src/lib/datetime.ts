/**
 * Timezone-aware date helpers. The Flutter app worked in device-local time;
 * on the server we reproduce that by passing the client's `tzOffset`
 * (minutes, as returned by `Date.prototype.getTimezoneOffset()` — positive
 * for zones behind UTC, e.g. IST = -330).
 *
 * Relationship: utcMs = localWallMs + tzOffset*60000.
 */

export interface LocalParts {
  year: number;
  month: number; // 0-11
  day: number;
  hour: number;
  minute: number;
  /** 1 = Monday … 7 = Sunday (matches Dart's DateTime.weekday). */
  weekday: number;
}

const MIN = 60_000;

/** Wall-clock parts of a UTC instant, in the given local offset. */
export function localParts(utc: Date, tzOffset: number): LocalParts {
  const shifted = new Date(utc.getTime() - tzOffset * MIN);
  const jsDay = shifted.getUTCDay(); // 0=Sun..6=Sat
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    weekday: jsDay === 0 ? 7 : jsDay,
  };
}

/** UTC instant of local midnight for the given local Y/M/D. */
export function localMidnightInstant(
  year: number,
  month: number,
  day: number,
  tzOffset: number,
): Date {
  return new Date(Date.UTC(year, month, day, 0, 0, 0) + tzOffset * MIN);
}

/** Start (inclusive) of the local day that `utc` falls in. */
export function startOfLocalDay(utc: Date, tzOffset: number): Date {
  const p = localParts(utc, tzOffset);
  return localMidnightInstant(p.year, p.month, p.day, tzOffset);
}

/** `YYYY-MM-DD` key for the local day of a UTC instant. */
export function localDayKey(utc: Date, tzOffset: number): string {
  const p = localParts(utc, tzOffset);
  const mm = String(p.month + 1).padStart(2, '0');
  const dd = String(p.day).padStart(2, '0');
  return `${p.year}-${mm}-${dd}`;
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 24 * 60 * 60 * 1000);
}

/**
 * `getTimezoneOffset()`-style offset (minutes) for an IANA timezone at a given
 * instant — used by the cron path where there's no client-supplied offset.
 * Returns 0 for an unknown/invalid zone.
 */
export function offsetForTimezone(timeZone: string, at: Date = new Date()): number {
  try {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const parts = dtf.formatToParts(at);
    const map: Record<string, string> = {};
    for (const p of parts) map[p.type] = p.value;
    const asUtc = Date.UTC(
      Number(map.year),
      Number(map.month) - 1,
      Number(map.day),
      Number(map.hour === '24' ? '0' : map.hour),
      Number(map.minute),
      Number(map.second),
    );
    return Math.round((at.getTime() - asUtc) / MIN);
  } catch {
    return 0;
  }
}

/**
 * Trailing `months` first-of-local-month instants ending with the current
 * month — ports `getRecentMonthTotals`. Returns ascending `[start, endExclusive]`.
 */
export function recentMonthWindows(
  now: Date,
  months: number,
  tzOffset: number,
): { monthStart: Date; start: Date; end: Date }[] {
  const p = localParts(now, tzOffset);
  const windows: { monthStart: Date; start: Date; end: Date }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const start = localMidnightInstant(p.year, p.month - i, 1, tzOffset);
    const end = localMidnightInstant(p.year, p.month - i + 1, 1, tzOffset);
    windows.push({ monthStart: start, start, end });
  }
  return windows;
}
