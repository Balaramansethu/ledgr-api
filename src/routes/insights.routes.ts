import { Router } from 'express';
import { User } from '../models/User';
import { requireAuth, userId } from '../middleware/auth';
import { asyncHandler } from '../lib/http';
import { ApiError } from '../lib/errors';
import { getTzOffset } from '../lib/request';
import { generateInsights } from '../services/insights.service';
import { getRecentMonthTotals } from '../services/expense.service';

export const insightsRouter = Router();
insightsRouter.use(requireAuth);

/** Smart tips. Ports generateInsights. */
insightsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = await User.findById(userId(req)).select('settings.currencyCode').lean();
    if (!user) throw ApiError.unauthorized();
    const currencyCode = (user.settings?.currencyCode as string | undefined) ?? 'INR';
    const tips = await generateInsights(userId(req), currencyCode, getTzOffset(req));
    res.json({ tips });
  }),
);

/** Trailing-N-month totals for the trend chart. Ports getRecentMonthTotals. */
insightsRouter.get(
  '/monthly-totals',
  asyncHandler(async (req, res) => {
    const months = Math.min(24, Math.max(1, Number(req.query.months) || 6));
    const points = await getRecentMonthTotals(userId(req), months, getTzOffset(req));
    res.json({ points });
  }),
);
