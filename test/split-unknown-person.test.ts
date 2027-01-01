import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app';
import { Split } from '../src/models/Split';

const app: Express = createApp();

async function newUser(email: string) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .send({ email, password: 'password123', name: 'Test User' });
  expect(res.status).toBe(201);
  return agent;
}

describe('splits with an unknown person', () => {
  it('refuses the request and keeps the existing splits', async () => {
    const agent = await newUser('unknown-person@example.com');
    const person = await agent.post('/api/people').send({ name: 'Sam' });
    const personId = person.body.person.id;

    const expense = await agent
      .post('/api/expenses')
      .send({ amount: 100, description: 'Dinner', category: 'food' });
    const expenseId = expense.body.expense.id;

    const first = await agent.put(`/api/expenses/${expenseId}/splits`).send({
      totalAmount: 100,
      description: 'Dinner',
      category: 'food',
      splits: [{ personId, splitAmount: 40 }],
    });
    expect(first.status).toBe(200);
    expect(first.body.splits).toHaveLength(1);

    const unknownId = '64b64c1f1f1f1f1f1f1f1f1f';
    const second = await agent.put(`/api/expenses/${expenseId}/splits`).send({
      totalAmount: 100,
      description: 'Dinner',
      category: 'food',
      splits: [{ personId: unknownId, splitAmount: 40 }],
    });
    expect(second.status).toBe(400);

    const splits = await agent.get(`/api/expenses/${expenseId}/splits`);
    expect(splits.body.splits).toHaveLength(1);
    expect(splits.body.splits[0].personId).toBe(personId);
  });

  it('refuses a malformed personId too', async () => {
    const agent = await newUser('malformed-person@example.com');
    const expense = await agent
      .post('/api/expenses')
      .send({ amount: 50, description: 'Snack', category: 'food' });
    const expenseId = expense.body.expense.id;

    const res = await agent.put(`/api/expenses/${expenseId}/splits`).send({
      totalAmount: 50,
      description: 'Snack',
      category: 'food',
      splits: [{ personId: 'not-an-object-id', splitAmount: 50 }],
    });
    expect(res.status).toBe(400);

    const splits = await agent.get(`/api/expenses/${expenseId}/splits`);
    expect(splits.body.splits).toHaveLength(0);
  });

  it('accepts a personId sent in capital letters', async () => {
    const agent = await newUser('uppercase-person@example.com');
    const person = await agent.post('/api/people').send({ name: 'Sam' });
    const personId = person.body.person.id as string;

    const expense = await agent
      .post('/api/expenses')
      .send({ amount: 60, description: 'Coffee', category: 'food' });
    const expenseId = expense.body.expense.id;

    const res = await agent.put(`/api/expenses/${expenseId}/splits`).send({
      totalAmount: 60,
      description: 'Coffee',
      category: 'food',
      splits: [{ personId: personId.toUpperCase(), splitAmount: 60 }],
    });
    expect(res.status).toBe(200);
    expect(res.body.splits).toHaveLength(1);
    expect(res.body.splits[0].personName).toBe('Sam');
  });

  it('refuses the same person listed twice', async () => {
    const agent = await newUser('dup-person@example.com');
    const person = await agent.post('/api/people').send({ name: 'Sam' });
    const personId = person.body.person.id;

    const expense = await agent
      .post('/api/expenses')
      .send({ amount: 100, description: 'Dinner', category: 'food' });
    const expenseId = expense.body.expense.id;

    const res = await agent.put(`/api/expenses/${expenseId}/splits`).send({
      totalAmount: 100,
      description: 'Dinner',
      category: 'food',
      splits: [
        { personId, splitAmount: 40 },
        { personId, splitAmount: 60 },
      ],
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Duplicate/i);

    const splits = await agent.get(`/api/expenses/${expenseId}/splits`);
    expect(splits.body.splits).toHaveLength(0);
  });

  it('lists every wrong id once, in one error', async () => {
    const agent = await newUser('combined-wrong@example.com');
    const person = await agent.post('/api/people').send({ name: 'Sam' });
    const personId = person.body.person.id;

    const expense = await agent
      .post('/api/expenses')
      .send({ amount: 90, description: 'Drinks', category: 'food' });
    const expenseId = expense.body.expense.id;

    const first = await agent.put(`/api/expenses/${expenseId}/splits`).send({
      totalAmount: 90,
      description: 'Drinks',
      category: 'food',
      splits: [{ personId, splitAmount: 90 }],
    });
    expect(first.status).toBe(200);

    const malformedId = 'not-an-object-id';
    const missingId = '64b64c1f1f1f1f1f1f1f1f1f';
    const res = await agent.put(`/api/expenses/${expenseId}/splits`).send({
      totalAmount: 90,
      description: 'Drinks',
      category: 'food',
      splits: [
        { personId: malformedId, splitAmount: 45 },
        { personId: missingId, splitAmount: 45 },
      ],
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain(malformedId);
    expect(res.body.error).toContain(missingId);
    expect(res.body.error.split(malformedId).length - 1).toBe(1);
    expect(res.body.error.split(missingId).length - 1).toBe(1);

    const splits = await agent.get(`/api/expenses/${expenseId}/splits`);
    expect(splits.body.splits).toHaveLength(1);
  });

  it('keeps the existing splits when saving the new ones fails', async () => {
    const agent = await newUser('save-failure@example.com');
    const person = await agent.post('/api/people').send({ name: 'Sam' });
    const personId = person.body.person.id;

    const expense = await agent
      .post('/api/expenses')
      .send({ amount: 100, description: 'Dinner', category: 'food' });
    const expenseId = expense.body.expense.id;

    const first = await agent.put(`/api/expenses/${expenseId}/splits`).send({
      totalAmount: 100,
      description: 'Dinner',
      category: 'food',
      splits: [{ personId, splitAmount: 40 }],
    });
    expect(first.status).toBe(200);

    const spy = vi
      .spyOn(Split, 'insertMany')
      .mockRejectedValueOnce(new Error('the database dropped out'));

    const second = await agent.put(`/api/expenses/${expenseId}/splits`).send({
      totalAmount: 100,
      description: 'Dinner',
      category: 'food',
      splits: [{ personId, splitAmount: 70 }],
    });
    expect(second.status).toBe(500);
    spy.mockRestore();

    const splits = await agent.get(`/api/expenses/${expenseId}/splits`);
    expect(splits.body.splits).toHaveLength(1);
    expect(splits.body.splits[0].splitAmount).toBe(40);
  });

  it('reloads User, Expense and Split without "Cannot overwrite ... model once compiled"', async () => {
    const firstUser = await import('../src/models/User');
    const firstExpense = await import('../src/models/Expense');
    const firstSplit = await import('../src/models/Split');
    expect(firstUser.User).toBeDefined();
    expect(firstExpense.Expense).toBeDefined();
    expect(firstSplit.Split).toBeDefined();

    vi.resetModules();

    await expect(import('../src/models/User')).resolves.toBeDefined();
    await expect(import('../src/models/Expense')).resolves.toBeDefined();
    await expect(import('../src/models/Split')).resolves.toBeDefined();
  });
});
