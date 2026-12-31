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

describe('expense list tie-break on /all', () => {
  it('breaks a same-createdAt tie by expense id, same as the main list', async () => {
    const agent = await newUser('all-tie@example.com');
    const base = Date.now();

    const d = await agent.post('/api/expenses').send({
      amount: 1,
      description: 'D oldest',
      category: 'food',
      createdAt: new Date(base).toISOString(),
    });
    const a = await agent.post('/api/expenses').send({
      amount: 2,
      description: 'A tie first-created',
      category: 'food',
      createdAt: new Date(base + 10000).toISOString(),
    });
    const b = await agent.post('/api/expenses').send({
      amount: 3,
      description: 'B tie second-created',
      category: 'food',
      createdAt: new Date(base + 10000).toISOString(),
    });
    const c = await agent.post('/api/expenses').send({
      amount: 4,
      description: 'C newest',
      category: 'food',
      createdAt: new Date(base + 20000).toISOString(),
    });

    const res = await agent.get('/api/expenses/all');
    const ids = res.body.expenses.map((e: { id: string }) => e.id);
    expect(ids).toEqual([
      c.body.expense.id,
      b.body.expense.id,
      a.body.expense.id,
      d.body.expense.id,
    ]);
  });
});
