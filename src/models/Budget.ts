import { Schema, model, type InferSchemaType, type Types } from 'mongoose';

const budgetSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: { createdAt: false, updatedAt: true } },
);

budgetSchema.index({ userId: 1, createdAt: -1 });

export type BudgetDoc = InferSchemaType<typeof budgetSchema> & { _id: Types.ObjectId };

export const Budget = model('Budget', budgetSchema);
