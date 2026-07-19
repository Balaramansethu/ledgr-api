import { Schema, model, type InferSchemaType, type Types } from 'mongoose';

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

export const Split = model('Split', splitSchema);
