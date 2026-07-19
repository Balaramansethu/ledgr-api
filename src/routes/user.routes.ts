import { Router } from 'express';
import { settingsSchema } from '@ledgr/shared';
import { z } from 'zod';
import { User } from '../models/User';
import { requireAuth, userId } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../lib/http';
import { ApiError } from '../lib/errors';
import { toUserDto } from '../lib/dto';

export const userRouter = Router();
userRouter.use(requireAuth);

/** Update profile name + preferences (currency, theme, reminders, timezone). */
userRouter.patch(
  '/me',
  validate(settingsSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const update: Record<string, unknown> = {};
    if (typeof body.name === 'string') update.name = body.name;
    for (const key of [
      'currencyCode',
      'themeMode',
      'reminderEnabled',
      'reminderTime',
      'timezone',
    ]) {
      if (body[key] !== undefined) update[`settings.${key}`] = body[key];
    }

    const user = await User.findByIdAndUpdate(userId(req), { $set: update }, { new: true });
    if (!user) throw ApiError.unauthorized();
    res.json({ user: toUserDto(user) });
  }),
);

/** Mark onboarding complete (optionally saving name + currency at once). */
userRouter.post(
  '/me/complete-onboarding',
  validate(
    z.object({
      name: z.string().trim().min(1).max(80).optional(),
      currencyCode: z.string().max(8).optional(),
    }),
  ),
  asyncHandler(async (req, res) => {
    const { name, currencyCode } = req.body as { name?: string; currencyCode?: string };
    const update: Record<string, unknown> = { onboardedAt: new Date() };
    if (name) update.name = name;
    if (currencyCode) update['settings.currencyCode'] = currencyCode;

    const user = await User.findByIdAndUpdate(userId(req), { $set: update }, { new: true });
    if (!user) throw ApiError.unauthorized();
    res.json({ user: toUserDto(user) });
  }),
);
