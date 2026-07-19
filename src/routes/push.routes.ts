import { Router } from 'express';
import { Types } from 'mongoose';
import { pushSubscriptionSchema } from '@ledgr/shared';
import { env } from '../config/env';
import { PushSubscription } from '../models/PushSubscription';
import { requireAuth, userId } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../lib/http';

export const pushRouter = Router();

/** Public VAPID key for the browser to subscribe with (no auth needed). */
pushRouter.get('/public-key', (_req, res) => {
  res.json({ key: env.vapid.enabled ? env.vapid.publicKey : null });
});

pushRouter.use(requireAuth);

pushRouter.post(
  '/subscribe',
  validate(pushSubscriptionSchema),
  asyncHandler(async (req, res) => {
    const owner = new Types.ObjectId(userId(req));
    const { endpoint, keys } = req.body as {
      endpoint: string;
      keys: { p256dh: string; auth: string };
    };
    await PushSubscription.updateOne(
      { userId: owner, endpoint },
      { $set: { userId: owner, endpoint, keys } },
      { upsert: true },
    );
    res.status(201).json({ ok: true });
  }),
);

pushRouter.delete(
  '/subscribe',
  asyncHandler(async (req, res) => {
    const endpoint = (req.body as { endpoint?: string })?.endpoint ?? req.query.endpoint;
    await PushSubscription.deleteOne({
      userId: new Types.ObjectId(userId(req)),
      endpoint: String(endpoint ?? ''),
    });
    res.status(204).end();
  }),
);
