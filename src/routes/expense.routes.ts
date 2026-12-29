import { Router } from 'express';
import { Types } from 'mongoose';
import { expenseInputSchema, expenseUpdateSchema, replaceSplitsSchema } from '@ledgr/shared';
import { Expense } from '../models/Expense';
import { Split } from '../models/Split';
import { Person } from '../models/Person';
import { requireAuth, userId } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../lib/http';
import { ApiError } from '../lib/errors';
import { getDateParam, requireId } from '../lib/request';
import { getCategoryTotals } from '../services/expense.service';
import { toExpenseDto, toSplitDto } from '../lib/dto';

export const expenseRouter = Router();
expenseRouter.use(requireAuth);

const uid = (req: import('express').Request) => new Types.ObjectId(userId(req));

/** List expenses, optionally within [from, to). Newest first. */
expenseRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const from = getDateParam(req, 'from');
    const to = getDateParam(req, 'to');
    const query: Record<string, unknown> = { userId: uid(req) };
    if (from && to) query.createdAt = { $gte: from, $lt: to };

    const docs = await Expense.find(query).sort({ createdAt: -1 }).lean();
    res.json({ expenses: docs.map(toExpenseDto) });
  }),
);

/** All expenses regardless of month (detail view / export). */
expenseRouter.get(
  '/all',
  asyncHandler(async (req, res) => {
    const docs = await Expense.find({ userId: uid(req) }).sort({ createdAt: -1 }).lean();
    res.json({ expenses: docs.map(toExpenseDto) });
  }),
);

/** Category totals for [from, to). Ports getMonthlySummary. */
expenseRouter.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const from = getDateParam(req, 'from');
    const to = getDateParam(req, 'to');
    if (!from || !to) throw ApiError.badRequest('from and to are required');
    const summary = await getCategoryTotals(userId(req), from, to);
    res.json({ summary });
  }),
);

/** Create an expense. */
expenseRouter.post(
  '/',
  validate(expenseInputSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const doc = await Expense.create({
      userId: uid(req),
      amount: body.amount,
      description: body.description,
      category: body.category,
      customCategoryKey: body.customCategoryKey ?? null,
      imageUrl: body.imageUrl ?? null,
      createdAt: body.createdAt ? new Date(body.createdAt as string) : new Date(),
    });
    res.status(201).json({ expense: toExpenseDto(doc) });
  }),
);

/** Update an expense. Passing imageUrl: null clears the receipt. */
expenseRouter.patch(
  '/:id',
  validate(expenseUpdateSchema),
  asyncHandler(async (req, res) => {
    const id = requireId(req);
    const body = req.body as Record<string, unknown>;
    const update: Record<string, unknown> = {};
    for (const key of ['amount', 'description', 'category', 'customCategoryKey', 'imageUrl']) {
      if (body[key] !== undefined) update[key] = body[key];
    }
    if (body.createdAt !== undefined) update.createdAt = new Date(body.createdAt as string);

    const doc = await Expense.findOneAndUpdate(
      { _id: id, userId: uid(req) },
      { $set: update },
      { new: true },
    );
    if (!doc) throw ApiError.notFound('Expense not found');
    res.json({ expense: toExpenseDto(doc) });
  }),
);

/** Delete an expense and cascade its splits. Ports deleteExpense. */
expenseRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = requireId(req);
    const owner = uid(req);
    const expense = await Expense.findOne({ _id: id, userId: owner });
    if (!expense) throw ApiError.notFound('Expense not found');
    await Split.deleteMany({ userId: owner, expenseId: expense._id });
    await Expense.deleteOne({ _id: expense._id, userId: owner });
    res.status(204).end();
  }),
);

/** Splits attached to an expense. */
expenseRouter.get(
  '/:id/splits',
  asyncHandler(async (req, res) => {
    const id = requireId(req);
    const docs = await Split.find({ userId: uid(req), expenseId: id }).lean();
    res.json({ splits: docs.map(toSplitDto) });
  }),
);

/** Replace the full set of splits on an expense. Ports replaceSplits / addSplitsToExpense. */
expenseRouter.put(
  '/:id/splits',
  validate(replaceSplitsSchema),
  asyncHandler(async (req, res) => {
    const id = requireId(req);
    const owner = uid(req);
    const expense = await Expense.findOne({ _id: id, userId: owner });
    if (!expense) throw ApiError.notFound('Expense not found');

    const body = req.body as {
      totalAmount: number;
      description: string;
      category: string;
      customCategoryKey?: string | null;
      splits: { personId: string; splitAmount: number }[];
    };

    // Resolve person names. Every personId must belong to this user, or the
    // whole request is refused before anything is deleted.
    const unknownIds = body.splits
      .map((s) => s.personId)
      .filter((id) => !Types.ObjectId.isValid(id));
    if (unknownIds.length > 0) {
      throw ApiError.badRequest(`Unknown person id(s): ${unknownIds.join(', ')}`);
    }

    const personIds = body.splits.map((s) => s.personId);
    const people = await Person.find({ userId: owner, _id: { $in: personIds } })
      .select('_id name')
      .lean();
    const nameById = new Map(people.map((p) => [p._id.toString(), p.name]));

    const missingIds = personIds.filter((id) => !nameById.has(id));
    if (missingIds.length > 0) {
      throw ApiError.badRequest(`Unknown person id(s): ${missingIds.join(', ')}`);
    }

    const now = new Date();
    const entries = body.splits.map((s) => ({
      userId: owner,
      expenseId: expense._id,
      personId: new Types.ObjectId(s.personId),
      personName: nameById.get(s.personId)!,
      totalAmount: body.totalAmount,
      splitAmount: s.splitAmount,
      description: body.description,
      category: body.category,
      createdAt: now,
    }));

    await Split.deleteMany({ userId: owner, expenseId: expense._id });
    if (entries.length > 0) await Split.insertMany(entries);

    const docs = await Split.find({ userId: owner, expenseId: expense._id }).lean();
    res.json({ splits: docs.map(toSplitDto) });
  }),
);
