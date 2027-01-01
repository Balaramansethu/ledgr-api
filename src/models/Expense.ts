import mongoose, { Schema, type InferSchemaType, type Model, type Types } from 'mongoose';

// mongoose.model(name, schema) throws "Cannot overwrite `<name>` model once
// compiled" if called twice for the same name on the same mongoose instance.
// The test runner re-evaluates this module per test file while mongoose's
// own model registry stays shared across the process, so reuse an
// already-compiled model instead of recompiling it. Calling through the
// `mongoose` object (not a destructured `model` import) matters: a
// destructured binding is captured once, before any guard code below it
// could take effect.
function registerModel<T extends Model<any>>(name: string, compile: () => T): T {
  return (mongoose.models[name] as T | undefined) ?? compile();
}

const expenseSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true },
    description: { type: String, required: true },
    category: { type: String, required: true, default: 'other' },
    customCategoryKey: { type: String, default: null },
    createdAt: { type: Date, required: true, default: Date.now },
    imageUrl: { type: String, default: null },
    // Recurring idempotency markers — port of expenses.recurring_id / recurring_period
    recurringId: { type: Schema.Types.ObjectId, ref: 'RecurringExpense', default: null },
    recurringPeriod: { type: String, default: null }, // "YYYY-MM"
  },
  { timestamps: { createdAt: false, updatedAt: true } },
);

// Ports idx_expenses_created_at / idx_expenses_category, scoped per user.
expenseSchema.index({ userId: 1, createdAt: -1 });
expenseSchema.index({ userId: 1, category: 1 });
// Ports idx_expenses_recurring — one auto-log per (rule, month), guarantees idempotency.
expenseSchema.index(
  { userId: 1, recurringId: 1, recurringPeriod: 1 },
  { unique: true, partialFilterExpression: { recurringId: { $type: 'objectId' } } },
);

export type ExpenseDoc = InferSchemaType<typeof expenseSchema> & { _id: Types.ObjectId };

export const Expense = registerModel('Expense', () => mongoose.model('Expense', expenseSchema));
