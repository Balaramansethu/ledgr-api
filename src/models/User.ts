import { Schema, model, type InferSchemaType, type Types } from 'mongoose';
import { DEFAULT_CURRENCY_CODE } from '@ledgr/shared';

const settingsSchema = new Schema(
  {
    currencyCode: { type: String, default: DEFAULT_CURRENCY_CODE },
    themeMode: { type: String, enum: ['system', 'light', 'dark'], default: 'system' },
    reminderEnabled: { type: Boolean, default: false },
    reminderTime: { type: String, default: '20:00' }, // HH:mm, local to timezone
    timezone: { type: String, default: 'UTC' },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    onboardedAt: { type: Date, default: null },
    settings: { type: settingsSchema, default: () => ({}) },
  },
  { timestamps: true },
);

export type UserDoc = InferSchemaType<typeof userSchema> & { _id: Types.ObjectId };

export const User = model('User', userSchema);
