import { Router } from 'express';
import { Types } from 'mongoose';
import { budgetInputSchema } from '@ledgr/shared';
import { Budget } from '../models/Budget';
import { requireAuth, userId } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../lib/http';
import { ApiError } from '../lib/errors';
import { getDateParam, getTzOffset } from '../lib/request';
import { getActiveBudget } from '../services/budget.service';
import { getDailyExpenses } from '../services/expense.service';
import { toBudgetDto } from '../lib/dto';

export const budgetRouter = Router();
budgetRouter.use(requireAuth);

/** The active budget, or null. */
budgetRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const doc = await getActiveBudget(userId(req));
    res.json({ budget: doc ? toBudgetDto(doc) : null });
  }),
);

/** Set the monthly budget (single active — replace-on-write). Ports insertBudget. */
budgetRouter.put(
  '/',
  validate(budgetInputSchema),
  asyncHandler(async (req, res) => {
    const owner = new Types.ObjectId(userId(req));
    const { amount, startDate, endDate } = req.body as {
      amount: number;
      startDate: string;
      endDate: string;
    };
    await Budget.deleteMany({ userId: owner });
    const doc = await Budget.create({
      userId: owner,
      amount,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
    });
    res.json({ budget: toBudgetDto(doc) });
  }),
);

budgetRouter.delete(
  '/',
  asyncHandler(async (req, res) => {
    await Budget.deleteMany({ userId: new Types.ObjectId(userId(req)) });
    res.status(204).end();
  }),
);

/** Daily "actual share" totals for the calendar heatmap. Ports getDailyExpenses. */
budgetRouter.get(
  '/daily',
  asyncHandler(async (req, res) => {
    const from = getDateParam(req, 'from');
    const to = getDateParam(req, 'to');
    if (!from || !to) throw ApiError.badRequest('from and to are required');
    const daily = await getDailyExpenses(userId(req), from, to, getTzOffset(req));
    res.json({ daily });
  }),
);
