import { Schema, model, type InferSchemaType, type Types } from 'mongoose';

const recurringSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true },
    description: { type: String, required: true },
    category: { type: String, required: true, default: 'other' },
    customCategoryKey: { type: String, default: null },
    dayOfMonth: { type: Number, required: true }, // 1-28, safe for all months
    isActive: { type: Boolean, default: true },
    createdAt: { type: Date, required: true, default: Date.now },
    lastLoggedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: false, updatedAt: true } },
);

recurringSchema.index({ userId: 1, isActive: 1 });

export type RecurringDoc = InferSchemaType<typeof recurringSchema> & { _id: Types.ObjectId };

export const RecurringExpense = model('RecurringExpense', recurringSchema);
