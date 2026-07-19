import { Schema, model, type InferSchemaType, type Types } from 'mongoose';

const personSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true },
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: { createdAt: false, updatedAt: true } },
);

personSchema.index({ userId: 1, name: 1 });

export type PersonDoc = InferSchemaType<typeof personSchema> & { _id: Types.ObjectId };

export const Person = model('Person', personSchema);
