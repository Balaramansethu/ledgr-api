import { Types } from 'mongoose';
import { Budget, type BudgetDoc } from '../models/Budget';

/** Most recent budget for a user (the single active one). Ports getActiveBudget. */
export async function getActiveBudget(userId: string): Promise<BudgetDoc | null> {
  return Budget.findOne({ userId: new Types.ObjectId(userId) })
    .sort({ createdAt: -1 })
    .lean<BudgetDoc | null>();
}
