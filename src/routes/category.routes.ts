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

/** Throws a 400 if `key` is set but isn't one of this user's own custom categories. */
export async function assertCustomCategoryKey(
  owner: Types.ObjectId,
  key: string | null | undefined,
): Promise<void> {
  if (!key) return;
  const exists = await CustomCategory.exists({ userId: owner, key });
  if (!exists) throw ApiError.badRequest('Custom category not found');
}

categoryRouter.delete(
  '/:key',
  asyncHandler(async (req, res) => {
    const owner = uid(req);
    const category = await CustomCategory.findOne({ userId: owner, key: req.params.key });
    if (!category) throw ApiError.notFound('Category not found');
    // Reassign anything still pointing at the key before deleting it — a dangling
    // customCategoryKey would otherwise keep surfacing in the API and keep recurring
    // rules logging under it. Doing this first means a crash here just leaves the
    // category in place for the user to retry, instead of a 404 with no way to repair.
    const fallback = { category: 'other', customCategoryKey: null };
    const [expenseResult, recurringResult] = await Promise.all([
      Expense.updateMany({ userId: owner, customCategoryKey: req.params.key }, { $set: fallback }),
      RecurringExpense.updateMany({ userId: owner, customCategoryKey: req.params.key }, { $set: fallback }),
    ]);
    await CustomCategory.deleteOne({ userId: owner, key: req.params.key });
    res.json({ expensesMoved: expenseResult.modifiedCount, recurringMoved: recurringResult.modifiedCount });
  }),
);
