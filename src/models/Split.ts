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

const splitSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    expenseId: { type: Schema.Types.ObjectId, ref: 'Expense', required: true },
    personId: { type: Schema.Types.ObjectId, ref: 'Person', required: true },
    personName: { type: String, required: true },
    totalAmount: { type: Number, required: true },
    splitAmount: { type: Number, required: true },
    description: { type: String, required: true },
    category: { type: String, required: true },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: { createdAt: false, updatedAt: true } },
);

// Ports idx_splits_expense / idx_splits_person, scoped per user.
splitSchema.index({ userId: 1, expenseId: 1 });
splitSchema.index({ userId: 1, personId: 1 });

export type SplitDoc = InferSchemaType<typeof splitSchema> & { _id: Types.ObjectId };

export const Split = registerModel('Split', () => mongoose.model('Split', splitSchema));
