import { Router } from 'express';
import { Types } from 'mongoose';
import { recurringInputSchema, recurringUpdateSchema } from '@ledgr/shared';
import { RecurringExpense } from '../models/RecurringExpense';
import { requireAuth, userId } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../lib/http';
import { ApiError } from '../lib/errors';
import { getTzOffset, requireId } from '../lib/request';
import { processUserRecurring } from '../services/recurring.service';
import { toRecurringDto } from '../lib/dto';
import { assertCustomCategoryKey } from './category.routes';

export const recurringRouter = Router();
recurringRouter.use(requireAuth);

const uid = (req: import('express').Request) => new Types.ObjectId(userId(req));

recurringRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const docs = await RecurringExpense.find({ userId: uid(req) }).sort({ dayOfMonth: 1 }).lean();
    res.json({ recurring: docs.map(toRecurringDto) });
  }),
);

recurringRouter.post(
  '/',
  validate(recurringInputSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as Record<string, unknown>;
    await assertCustomCategoryKey(uid(req), body.customCategoryKey as string | null | undefined);
    const doc = await RecurringExpense.create({
      userId: uid(req),
      amount: body.amount,
      description: body.description,
      category: body.category,
      customCategoryKey: body.customCategoryKey ?? null,
      dayOfMonth: body.dayOfMonth,
      isActive: body.isActive ?? true,
    });
    res.status(201).json({ recurring: toRecurringDto(doc) });
  }),
);

/** Auto-log any due recurring expenses for this user (called on app load). */
recurringRouter.post(
  '/process',
  asyncHandler(async (req, res) => {
    const logged = await processUserRecurring(userId(req), getTzOffset(req));
    res.json({ logged });
  }),
);

recurringRouter.patch(
  '/:id',
  validate(recurringUpdateSchema),
  asyncHandler(async (req, res) => {
    const id = requireId(req);
    const body = req.body as Record<string, unknown>;
    if (body.customCategoryKey !== undefined) {
      await assertCustomCategoryKey(uid(req), body.customCategoryKey as string | null);
    }
    const doc = await RecurringExpense.findOneAndUpdate(
      { _id: id, userId: uid(req) },
      { $set: body },
      { new: true },
    );
    if (!doc) throw ApiError.notFound('Recurring rule not found');
    res.json({ recurring: toRecurringDto(doc) });
  }),
);

recurringRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = requireId(req);
    const result = await RecurringExpense.deleteOne({ _id: id, userId: uid(req) });
    if (result.deletedCount === 0) throw ApiError.notFound('Recurring rule not found');
    res.status(204).end();
  }),
);
