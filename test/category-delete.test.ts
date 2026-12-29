import { describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app';

const app: Express = createApp();

async function newUser(email: string) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .send({ email, password: 'password123', name: 'Test User' });
  expect(res.status).toBe(201);
  return agent;
}

describe('deleting a custom category', () => {
  it('moves its expenses and recurring rules to "other" instead of leaving a dangling key', async () => {
    const agent = await newUser('cat@example.com');

    const category = await agent
      .post('/api/categories')
      .send({ name: 'Hobbies', icon: 'star', color: '#123456' });
    expect(category.status).toBe(201);
    const key = category.body.category.key;

    const expense = await agent
      .post('/api/expenses')
      .send({ amount: 12, description: 'Yarn', category: 'other', customCategoryKey: key });
    expect(expense.status).toBe(201);
    const expenseId = expense.body.expense.id;

    const recurring = await agent.post('/api/recurring').send({
      amount: 9,
      description: 'Craft club',
      category: 'other',
      customCategoryKey: key,
      dayOfMonth: 1,
    });
    expect(recurring.status).toBe(201);
    const recurringId = recurring.body.recurring.id;

    const del = await agent.delete(`/api/categories/${key}`);
    expect(del.status).toBe(204);

    const all = await agent.get('/api/expenses/all');
    const movedExpense = all.body.expenses.find((e: { id: string }) => e.id === expenseId);
    expect(movedExpense.category).toBe('other');
    expect(movedExpense.customCategoryKey).toBeNull();

    const recurringList = await agent.get('/api/recurring');
    const movedRecurring = recurringList.body.recurring.find(
      (r: { id: string }) => r.id === recurringId,
    );
    expect(movedRecurring.category).toBe('other');
    expect(movedRecurring.customCategoryKey).toBeNull();
  });

  it('404s when the category does not exist, leaving nothing to reassign', async () => {
    const agent = await newUser('cat-missing@example.com');
    const res = await agent.delete('/api/categories/c_missing_1');
    expect(res.status).toBe(404);
  });
});
