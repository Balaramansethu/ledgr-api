import mongoose, { Schema, type InferSchemaType, type Model, type Types } from 'mongoose';
import { DEFAULT_CURRENCY_CODE } from '@ledgr/shared';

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

export const User = registerModel('User', () => mongoose.model('User', userSchema));
