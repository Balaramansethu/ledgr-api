import { Types } from 'mongoose';
import { RecurringExpense, type RecurringDoc } from '../models/RecurringExpense';
import { Expense } from '../models/Expense';
import { User } from '../models/User';
import { localMidnightInstant, localParts, offsetForTimezone } from '../lib/datetime';

/**
 * Auto-log due recurring expenses for one user — faithful port of
 * `ExpenseController.processRecurringExpenses` + `insertRecurringExpense`.
 *
 * Walks every month from each active rule's creation through the current
 * month; for each due date in the past it upserts on
 * (userId, recurringId, recurringPeriod). The unique partial index makes this
 * idempotent, so re-running (on every login / daily cron) never double-logs.
 *
 * Returns the number of expenses newly logged.
 */
export async function processUserRecurring(
  userId: string,
  tzOffset: number,
  now: Date = new Date(),
): Promise<number> {
  const uid = new Types.ObjectId(userId);
  const rules = await RecurringExpense.find({ userId: uid, isActive: true }).lean<RecurringDoc[]>();
  let totalLogged = 0;

  const nowParts = localParts(now, tzOffset);
  const endIdx = nowParts.year * 12 + nowParts.month;

  for (const rule of rules) {
    const created = localParts(new Date(rule.createdAt), tzOffset);
    const startIdx = created.year * 12 + created.month;
    let itemLogged = 0;

    for (let idx = startIdx; idx <= endIdx; idx++) {
      const y = Math.floor(idx / 12);
      const m = idx % 12;
      const dueDate = localMidnightInstant(y, m, rule.dayOfMonth, tzOffset);
      if (dueDate.getTime() > now.getTime()) continue;

      const period = `${y}-${String(m + 1).padStart(2, '0')}`;
      const result = await Expense.updateOne(
        { userId: uid, recurringId: rule._id, recurringPeriod: period },
        {
          $setOnInsert: {
            userId: uid,
            amount: rule.amount,
            description: rule.description,
            category: rule.category,
            customCategoryKey: rule.customCategoryKey ?? null,
            createdAt: dueDate,
            recurringId: rule._id,
            recurringPeriod: period,
          },
        },
        { upsert: true },
      );
      if (result.upsertedCount && result.upsertedCount > 0) itemLogged++;
    }

    if (itemLogged > 0) {
      await RecurringExpense.updateOne({ _id: rule._id }, { $set: { lastLoggedAt: now } });
      totalLogged += itemLogged;
    }
  }

  return totalLogged;
}

/** Process every user's recurring rules (cron entry point), using each user's timezone. */
export async function processAllRecurring(now: Date = new Date()): Promise<number> {
  const users = await User.find().select('_id settings.timezone').lean();
  let total = 0;
  for (const u of users) {
    const tz = (u.settings?.timezone as string | undefined) ?? 'UTC';
    total += await processUserRecurring(u._id.toString(), offsetForTimezone(tz, now), now);
  }
  return total;
}
