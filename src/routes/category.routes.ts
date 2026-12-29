import { Router } from 'express';
import { Types } from 'mongoose';
import { customCategoryInputSchema } from '@ledgr/shared';
import { CustomCategory } from '../models/CustomCategory';
import { Expense } from '../models/Expense';
import { RecurringExpense } from '../models/RecurringExpense';
import { requireAuth, userId } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../lib/http';
import { ApiError } from '../lib/errors';
import { toCustomCategoryDto } from '../lib/dto';

export const categoryRouter = Router();
categoryRouter.use(requireAuth);

const uid = (req: import('express').Request) => new Types.ObjectId(userId(req));

/** Slugify like ExpenseController.addCustomCategory: `c_<slug>_<timestamp>`. */
function makeKey(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `c_${slug}_${Date.now()}`;
}

categoryRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const docs = await CustomCategory.find({ userId: uid(req) }).sort({ createdAt: 1 }).lean();
    res.json({ categories: docs.map(toCustomCategoryDto) });
  }),
);

categoryRouter.post(
  '/',
  validate(customCategoryInputSchema),
  asyncHandler(async (req, res) => {
    const { name, icon, color } = req.body as { name: string; icon: string; color: string };
    const doc = await CustomCategory.create({
      userId: uid(req),
      key: makeKey(name),
      name,
      icon,
      color,
    });
    res.status(201).json({ category: toCustomCategoryDto(doc) });
  }),
);

categoryRouter.delete(
  '/:key',
  asyncHandler(async (req, res) => {
    const result = await CustomCategory.deleteOne({ userId: uid(req), key: req.params.key });
    if (result.deletedCount === 0) throw ApiError.notFound('Category not found');
    // Reassign anything still pointing at the deleted key — a dangling customCategoryKey
    // would otherwise keep surfacing in the API and keep recurring rules logging under it.
    const fallback = { category: 'other', customCategoryKey: null };
    await Expense.updateMany({ userId: uid(req), customCategoryKey: req.params.key }, { $set: fallback });
    await RecurringExpense.updateMany({ userId: uid(req), customCategoryKey: req.params.key }, { $set: fallback });
    res.status(204).end();
  }),
);
