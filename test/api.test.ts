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

describe('auth', () => {
  it('registers, authenticates /me, and rejects anonymous access', async () => {
    const agent = await newUser('a@example.com');

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('a@example.com');
    expect(me.body.user.settings.currencyCode).toBe('INR');

    const anon = await request(app).get('/api/expenses');
    expect(anon.status).toBe(401);
  });

  it('rejects duplicate email and bad credentials', async () => {
    await newUser('dup@example.com');
    const dup = await request(app)
      .post('/api/auth/register')
      .send({ email: 'dup@example.com', password: 'password123', name: 'X' });
    expect(dup.status).toBe(409);

    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email: 'dup@example.com', password: 'wrongpass' });
    expect(bad.status).toBe(401);
  });
});

describe('expenses + isolation', () => {
  it('scopes data per user', async () => {
    const alice = await newUser('alice@example.com');
    const bob = await newUser('bob@example.com');

    const created = await alice
      .post('/api/expenses')
      .send({ amount: 42.5, description: 'Lunch', category: 'food' });
    expect(created.status).toBe(201);
    expect(created.body.expense.amount).toBe(42.5);

    const aliceList = await alice.get('/api/expenses');
    expect(aliceList.body.expenses).toHaveLength(1);

    const bobList = await bob.get('/api/expenses');
    expect(bobList.body.expenses).toHaveLength(0);
  });

  it('summarizes categories over a range', async () => {
    const agent = await newUser('sum@example.com');
    const now = new Date();
    await agent.post('/api/expenses').send({ amount: 10, description: 'a', category: 'food' });
    await agent.post('/api/expenses').send({ amount: 5, description: 'b', category: 'food' });
    await agent.post('/api/expenses').send({ amount: 20, description: 'c', category: 'transport' });

    const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const to = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString();
    const res = await agent.get(`/api/expenses/summary?from=${from}&to=${to}`);
    expect(res.body.summary.food).toBe(15);
    expect(res.body.summary.transport).toBe(20);
  });
});

describe('splits + balances', () => {
  it('replaces splits and reports balances', async () => {
    const agent = await newUser('split@example.com');
    const person = await agent.post('/api/people').send({ name: 'Sam' });
    const personId = person.body.person.id;

    const expense = await agent
      .post('/api/expenses')
      .send({ amount: 100, description: 'Dinner', category: 'food' });
    const expenseId = expense.body.expense.id;

    const put = await agent.put(`/api/expenses/${expenseId}/splits`).send({
      totalAmount: 100,
      description: 'Dinner',
      category: 'food',
      splits: [{ personId, splitAmount: 40 }],
    });
    expect(put.status).toBe(200);
    expect(put.body.splits).toHaveLength(1);

    const balances = await agent.get('/api/people/balances');
    expect(balances.body.balances).toEqual([{ personId, total: 40 }]);

    // Settle up
    await agent.post(`/api/people/${personId}/clear`);
    const cleared = await agent.get('/api/people/balances');
    expect(cleared.body.balances).toHaveLength(0);
  });
});

describe('budget', () => {
  it('replaces on write (single active budget)', async () => {
    const agent = await newUser('budget@example.com');
    const start = new Date().toISOString();
    const end = new Date(Date.now() + 30 * 864e5).toISOString();

    await agent.put('/api/budget').send({ amount: 1000, startDate: start, endDate: end });
    await agent.put('/api/budget').send({ amount: 2000, startDate: start, endDate: end });

    const res = await agent.get('/api/budget');
    expect(res.body.budget.amount).toBe(2000);
  });
});

describe('recurring idempotency', () => {
  it('auto-logs once per month, even across repeated runs', async () => {
    const agent = await newUser('recurring@example.com');
    await agent
      .post('/api/recurring')
      .send({ amount: 15, description: 'Netflix', category: 'bills', dayOfMonth: 1 });

    const first = await agent.post('/api/recurring/process');
    expect(first.body.logged).toBeGreaterThanOrEqual(1);

    const second = await agent.post('/api/recurring/process');
    expect(second.body.logged).toBe(0);

    // Total logged expenses should equal the first run's count (no dupes).
    const all = await agent.get('/api/expenses/all');
    const recurringExpenses = all.body.expenses.filter(
      (e: { recurringId: string | null }) => e.recurringId !== null,
    );
    expect(recurringExpenses.length).toBe(first.body.logged);
  });
});

describe('backup import', () => {
  it('round-trips a Ledgr JSON backup, relinking splits', async () => {
    const agent = await newUser('import@example.com');
    const backup = {
      app: 'ledgr',
      version: 1,
      data: {
        people: [{ id: 1, name: 'Jordan', created_at: '2026-01-01T00:00:00.000Z' }],
        expenses: [
          {
            id: 10,
            amount: 80,
            description: 'Groceries',
            category: 'food',
            created_at: '2026-07-01T10:00:00.000Z',
          },
        ],
        splits: [
          {
            id: 100,
            expense_id: 10,
            person_id: 1,
            person_name: 'Jordan',
            total_amount: 80,
            split_amount: 30,
            description: 'Groceries',
            category: 'food',
            created_at: '2026-07-01T10:00:00.000Z',
          },
        ],
        budgets: [],
        recurring_expenses: [],
      },
    };

    const res = await agent.post('/api/data/import/backup').send(backup);
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(1);

    const all = await agent.get('/api/expenses/all');
    expect(all.body.expenses).toHaveLength(1);
    const expenseId = all.body.expenses[0].id;

    const splits = await agent.get(`/api/expenses/${expenseId}/splits`);
    expect(splits.body.splits).toHaveLength(1);
    expect(splits.body.splits[0].personName).toBe('Jordan');
    expect(splits.body.splits[0].splitAmount).toBe(30);
  });
});
