import { Router } from 'express';
import { Types } from 'mongoose';
import { personInputSchema } from '@ledgr/shared';
import { Person } from '../models/Person';
import { Split } from '../models/Split';
import { requireAuth, userId } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../lib/http';
import { ApiError } from '../lib/errors';
import { requireId } from '../lib/request';
import { toPersonDto, toSplitDto } from '../lib/dto';

export const personRouter = Router();
personRouter.use(requireAuth);

const uid = (req: import('express').Request) => new Types.ObjectId(userId(req));

/** People, alphabetical. */
personRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const docs = await Person.find({ userId: uid(req) }).sort({ name: 1 }).lean();
    res.json({ people: docs.map(toPersonDto) });
  }),
);

/** Outstanding balance per person (sum of split amounts). Ports getAllBalances. */
personRouter.get(
  '/balances',
  asyncHandler(async (req, res) => {
    const rows = await Split.aggregate<{ _id: Types.ObjectId; total: number }>([
      { $match: { userId: uid(req) } },
      { $group: { _id: '$personId', total: { $sum: '$splitAmount' } } },
    ]);
    res.json({ balances: rows.map((r) => ({ personId: r._id.toString(), total: r.total })) });
  }),
);

personRouter.post(
  '/',
  validate(personInputSchema),
  asyncHandler(async (req, res) => {
    const { name } = req.body as { name: string };
    const doc = await Person.create({ userId: uid(req), name });
    res.status(201).json({ person: toPersonDto(doc) });
  }),
);

/** Delete a person and their splits. */
personRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = requireId(req);
    const owner = uid(req);
    const person = await Person.findOne({ _id: id, userId: owner });
    if (!person) throw ApiError.notFound('Person not found');
    await Split.deleteMany({ userId: owner, personId: person._id });
    await Person.deleteOne({ _id: person._id, userId: owner });
    res.status(204).end();
  }),
);

/** A person's split ledger, newest first. Ports getSplitsForPerson. */
personRouter.get(
  '/:id/splits',
  asyncHandler(async (req, res) => {
    const id = requireId(req);
    const docs = await Split.find({ userId: uid(req), personId: id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ splits: docs.map(toSplitDto) });
  }),
);

/** Settle up: clear all of a person's splits. Ports clearPersonTab. */
personRouter.post(
  '/:id/clear',
  asyncHandler(async (req, res) => {
    const id = requireId(req);
    await Split.deleteMany({ userId: uid(req), personId: id });
    res.status(204).end();
  }),
);
