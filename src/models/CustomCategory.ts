import { Schema, model, type InferSchemaType, type Types } from 'mongoose';

const customCategorySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    key: { type: String, required: true },
    name: { type: String, required: true },
    icon: { type: String, required: true }, // lucide icon name (web replaces Material codepoint)
    color: { type: String, required: true }, // #RRGGBB
    createdAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: { createdAt: false, updatedAt: true } },
);

// A category key is unique within a user's set.
customCategorySchema.index({ userId: 1, key: 1 }, { unique: true });

export type CustomCategoryDoc = InferSchemaType<typeof customCategorySchema> & {
  _id: Types.ObjectId;
};

export const CustomCategory = model('CustomCategory', customCategorySchema);
