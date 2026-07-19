import { Types } from 'mongoose';
import type { CategorySummary, MonthlyTotalPoint } from '@ledgr/shared';
import { Expense } from '../models/Expense';
import { Split } from '../models/Split';
import { localDayKey, recentMonthWindows } from '../lib/datetime';

const oid = (userId: string) => new Types.ObjectId(userId);

/** Category → total over [from, to). Ports getMonthlySummary / getCategoryTotals. */
export async function getCategoryTotals(
  userId: string,
  from: Date,
  to: Date,
): Promise<CategorySummary> {
  const rows = await Expense.aggregate<{ _id: string; total: number }>([
    { $match: { userId: oid(userId), createdAt: { $gte: from, $lt: to } } },
    { $group: { _id: '$category', total: { $sum: '$amount' } } },
  ]);
  const summary: CategorySummary = {};
  for (const row of rows) summary[row._id ?? 'other'] = row.total;
  return summary;
}

/** Sum of amounts over [from, to). Ports getTotalInRange. */
export async function getTotalInRange(userId: string, from: Date, to: Date): Promise<number> {
  const rows = await Expense.aggregate<{ total: number }>([
    { $match: { userId: oid(userId), createdAt: { $gte: from, $lt: to } } },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);
  return rows[0]?.total ?? 0;
}

/** Count of expenses over [from, to). Ports getCountInRange. */
export async function getCountInRange(userId: string, from: Date, to: Date): Promise<number> {
  return Expense.countDocuments({ userId: oid(userId), createdAt: { $gte: from, $lt: to } });
}

/**
 * Per-day "my actual share" = expense amount minus what others owe on it.
 * Ports getDailyExpenses (database.dart:443), bucketed by local day.
 * Returns a map of `YYYY-MM-DD` → amount.
 */
export async function getDailyExpenses(
  userId: string,
  start: Date,
  end: Date,
  tzOffset: number,
): Promise<Record<string, number>> {
  const uid = oid(userId);
  const expenses = await Expense.find({ userId: uid, createdAt: { $gte: start, $lt: end } })
    .select('_id amount createdAt')
    .lean();

  const ids = expenses.map((e) => e._id);
  const splitByExpense = new Map<string, number>();
  if (ids.length > 0) {
    const splitRows = await Split.aggregate<{ _id: Types.ObjectId; total: number }>([
      { $match: { userId: uid, expenseId: { $in: ids } } },
      { $group: { _id: '$expenseId', total: { $sum: '$splitAmount' } } },
    ]);
    for (const row of splitRows) splitByExpense.set(row._id.toString(), row.total);
  }

  const daily: Record<string, number> = {};
  for (const e of expenses) {
    const key = localDayKey(new Date(e.createdAt), tzOffset);
    const othersOwe = splitByExpense.get(e._id.toString()) ?? 0;
    const actualShare = e.amount - othersOwe;
    daily[key] = (daily[key] ?? 0) + actualShare;
  }
  return daily;
}

/** Trailing-N-month totals for the insights trend. Ports getRecentMonthTotals. */
export async function getRecentMonthTotals(
  userId: string,
  months: number,
  tzOffset: number,
  now: Date = new Date(),
): Promise<MonthlyTotalPoint[]> {
  const windows = recentMonthWindows(now, months, tzOffset);
  const points: MonthlyTotalPoint[] = [];
  for (const w of windows) {
    const total = await getTotalInRange(userId, w.start, w.end);
    points.push({ month: w.monthStart.toISOString(), total });
  }
  return points;
}
