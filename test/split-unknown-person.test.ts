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
});
