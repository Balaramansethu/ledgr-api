import { Types } from 'mongoose';
import { toCategoryKey, type BackupPayload } from '@ledgr/shared';
import { Expense } from '../models/Expense';
import { Split } from '../models/Split';
import { Person } from '../models/Person';
import { Budget } from '../models/Budget';
import { RecurringExpense } from '../models/RecurringExpense';

type Row = Record<string, unknown>;

const num = (v: unknown, fallback = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

const date = (v: unknown): Date => {
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? new Date() : d;
};

const key = (v: unknown): string => String(v ?? '');

/**
 * Restore a Ledgr JSON backup into a user's account. Wipes the user's existing
 * data, then replays each table, remapping the backup's original ids
 * (integers from SQLite, or hex from a web export) to fresh ObjectIds while
 * preserving expense↔split↔person relationships.
 *
 * Device-local receipt paths (`image_path`) can't be used on the web, so
 * imported expenses come in without a receipt. Ports export_service.restoreFromJson.
 *
 * Returns the number of expenses imported.
 */
export async function restoreFromBackup(userId: string, payload: BackupPayload): Promise<number> {
  const uid = new Types.ObjectId(userId);
  const data = payload.data ?? {};

  // Wipe existing data for this user.
  await Promise.all([
    Split.deleteMany({ userId: uid }),
    Expense.deleteMany({ userId: uid }),
    RecurringExpense.deleteMany({ userId: uid }),
    Budget.deleteMany({ userId: uid }),
    Person.deleteMany({ userId: uid }),
  ]);

  // People
  const personIdMap = new Map<string, Types.ObjectId>();
  const peopleDocs = (data.people ?? []).map((row) => {
    const _id = new Types.ObjectId();
    personIdMap.set(key((row as Row).id), _id);
    return {
      _id,
      userId: uid,
      name: str((row as Row).name, 'Unknown'),
      createdAt: date((row as Row).created_at),
    };
  });
  if (peopleDocs.length) await Person.insertMany(peopleDocs);

  // Recurring
  const recurringIdMap = new Map<string, Types.ObjectId>();
  const recurringDocs = (data.recurring_expenses ?? []).map((row) => {
    const r = row as Row;
    const _id = new Types.ObjectId();
    recurringIdMap.set(key(r.id), _id);
    return {
      _id,
      userId: uid,
      amount: num(r.amount),
      description: str(r.description, 'Expense'),
      category: toCategoryKey(str(r.category)),
      customCategoryKey: (r.custom_category_key as string | null) ?? null,
      dayOfMonth: Math.min(28, Math.max(1, num(r.day_of_month, 1))),
      isActive: r.is_active === 1 || r.is_active === true,
      createdAt: date(r.created_at),
      lastLoggedAt: r.last_logged_at ? date(r.last_logged_at) : null,
    };
  });
  if (recurringDocs.length) await RecurringExpense.insertMany(recurringDocs);

  // Expenses
  const expenseIdMap = new Map<string, Types.ObjectId>();
  const expenseDocs = (data.expenses ?? []).map((row) => {
    const e = row as Row;
    const _id = new Types.ObjectId();
    expenseIdMap.set(key(e.id), _id);
    const oldRecurringId = e.recurring_id != null ? recurringIdMap.get(key(e.recurring_id)) : null;
    return {
      _id,
      userId: uid,
      amount: num(e.amount),
      description: str(e.description, 'Expense'),
      category: toCategoryKey(str(e.category)),
      customCategoryKey: (e.custom_category_key as string | null) ?? null,
      createdAt: date(e.created_at),
      imageUrl: null, // device-local paths don't transfer
      recurringId: oldRecurringId ?? null,
      recurringPeriod: (e.recurring_period as string | null) ?? null,
    };
  });
  if (expenseDocs.length) await Expense.insertMany(expenseDocs);

  // Splits (drop any whose expense/person didn't resolve)
  const splitDocs = (data.splits ?? [])
    .map((row) => {
      const s = row as Row;
      const expenseId = expenseIdMap.get(key(s.expense_id));
      const personId = personIdMap.get(key(s.person_id));
      if (!expenseId || !personId) return null;
      return {
        userId: uid,
        expenseId,
        personId,
        personName: str(s.person_name, 'Unknown'),
        totalAmount: num(s.total_amount),
        splitAmount: num(s.split_amount),
        description: str(s.description),
        category: str(s.category, 'other'),
        createdAt: date(s.created_at),
      };
    })
    .filter((s): s is NonNullable<typeof s> => s !== null);
  if (splitDocs.length) await Split.insertMany(splitDocs);

  // Budgets
  const budgetDocs = (data.budgets ?? []).map((row) => {
    const b = row as Row;
    return {
      userId: uid,
      amount: num(b.amount),
      startDate: date(b.start_date),
      endDate: date(b.end_date),
      createdAt: date(b.created_at),
    };
  });
  if (budgetDocs.length) await Budget.insertMany(budgetDocs);

  return expenseDocs.length;
}
