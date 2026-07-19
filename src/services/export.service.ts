import { Types } from 'mongoose';
import { Expense } from '../models/Expense';
import { Split } from '../models/Split';
import { Person } from '../models/Person';
import { Budget } from '../models/Budget';
import { RecurringExpense } from '../models/RecurringExpense';

const BACKUP_VERSION = 1;

function toIsoOrNull(d: Date | null | undefined): string | null {
  return d ? new Date(d).toISOString() : null;
}

/**
 * Build a portable JSON backup with the exact shape the Flutter app produces
 * (`export_service.dart`) so files round-trip in either direction.
 */
export async function buildBackupJson(userId: string): Promise<Record<string, unknown>> {
  const uid = new Types.ObjectId(userId);
  const [expenses, splits, people, budgets, recurring] = await Promise.all([
    Expense.find({ userId: uid }).lean(),
    Split.find({ userId: uid }).lean(),
    Person.find({ userId: uid }).lean(),
    Budget.find({ userId: uid }).lean(),
    RecurringExpense.find({ userId: uid }).lean(),
  ]);

  return {
    app: 'ledgr',
    version: BACKUP_VERSION,
    exported_at: new Date().toISOString(),
    data: {
      expenses: expenses.map((e) => ({
        id: e._id.toString(),
        amount: e.amount,
        description: e.description,
        category: e.category,
        custom_category_key: e.customCategoryKey ?? null,
        created_at: new Date(e.createdAt).toISOString(),
        image_path: e.imageUrl ?? null,
        recurring_id: e.recurringId ? e.recurringId.toString() : null,
        recurring_period: e.recurringPeriod ?? null,
      })),
      splits: splits.map((s) => ({
        id: s._id.toString(),
        expense_id: s.expenseId.toString(),
        person_id: s.personId.toString(),
        person_name: s.personName,
        total_amount: s.totalAmount,
        split_amount: s.splitAmount,
        description: s.description,
        category: s.category,
        created_at: new Date(s.createdAt).toISOString(),
      })),
      people: people.map((p) => ({
        id: p._id.toString(),
        name: p.name,
        created_at: new Date(p.createdAt).toISOString(),
      })),
      budgets: budgets.map((b) => ({
        id: b._id.toString(),
        amount: b.amount,
        start_date: new Date(b.startDate).toISOString(),
        end_date: new Date(b.endDate).toISOString(),
        created_at: new Date(b.createdAt).toISOString(),
      })),
      recurring_expenses: recurring.map((r) => ({
        id: r._id.toString(),
        amount: r.amount,
        description: r.description,
        category: r.category,
        custom_category_key: r.customCategoryKey ?? null,
        day_of_month: r.dayOfMonth,
        is_active: r.isActive ? 1 : 0,
        created_at: new Date(r.createdAt).toISOString(),
        last_logged_at: toIsoOrNull(r.lastLoggedAt),
      })),
    },
  };
}

function csvCell(value: unknown): string {
  const s = value == null ? '' : String(value);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** CSV export — ports exportExpensesCsv columns. */
export async function buildExpensesCsv(userId: string): Promise<string> {
  const rows = await Expense.find({ userId: new Types.ObjectId(userId) })
    .sort({ createdAt: -1 })
    .lean();
  const header = ['Date', 'Description', 'Category', 'Amount', 'Has Receipt'];
  const lines = [header.join(',')];
  for (const e of rows) {
    lines.push(
      [
        csvCell(new Date(e.createdAt).toISOString()),
        csvCell(e.description),
        csvCell(e.category),
        csvCell(e.amount),
        csvCell(e.imageUrl ? 'yes' : 'no'),
      ].join(','),
    );
  }
  return lines.join('\n');
}
