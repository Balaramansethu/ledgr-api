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

describe('expense search, filter and pagination', () => {
  it('searches by description', async () => {
    const agent = await newUser('search@example.com');
    await agent.post('/api/expenses').send({ amount: 10, description: 'Lunch at cafe', category: 'food' });
    await agent.post('/api/expenses').send({ amount: 20, description: 'Taxi ride', category: 'transport' });

    const res = await agent.get('/api/expenses?q=lunch');
    expect(res.status).toBe(200);
    expect(res.body.expenses).toHaveLength(1);
    expect(res.body.expenses[0].description).toBe('Lunch at cafe');
  });

  it('filters by category, amount and person together', async () => {
    const agent = await newUser('filter@example.com');
    const person = await agent.post('/api/people').send({ name: 'Sam' });
    const personId = person.body.person.id;

    const food1 = await agent
      .post('/api/expenses')
      .send({ amount: 50, description: 'Groceries', category: 'food' });
    await agent.post('/api/expenses').send({ amount: 5, description: 'Snack', category: 'food' });
    await agent.post('/api/expenses').send({ amount: 50, description: 'Fuel', category: 'transport' });

    await agent.put(`/api/expenses/${food1.body.expense.id}/splits`).send({
      totalAmount: 50,
      description: 'Groceries',
      category: 'food',
      splits: [{ personId, splitAmount: 20 }],
    });

    const res = await agent.get(
      `/api/expenses?category=food&minAmount=40&maxAmount=60&personId=${personId}`,
    );
    expect(res.status).toBe(200);
    expect(res.body.expenses).toHaveLength(1);
    expect(res.body.expenses[0].description).toBe('Groceries');
  });

  it('pages the list and reports a total count, newest first', async () => {
    const agent = await newUser('page@example.com');
    const base = Date.now();
    for (let i = 0; i < 5; i += 1) {
      await agent.post('/api/expenses').send({
        amount: i + 1,
        description: `item ${i}`,
        category: 'food',
        createdAt: new Date(base + i * 1000).toISOString(),
      });
    }

    const firstPage = await agent.get('/api/expenses?page=1&pageSize=2');
    expect(firstPage.status).toBe(200);
    expect(firstPage.body.expenses).toHaveLength(2);
    expect(firstPage.body.total).toBe(5);
    expect(firstPage.body.page).toBe(1);
    expect(firstPage.body.pageSize).toBe(2);
    expect(firstPage.body.expenses[0].description).toBe('item 4');

    const secondPage = await agent.get('/api/expenses?page=2&pageSize=2');
    expect(secondPage.body.expenses).toHaveLength(2);
    expect(secondPage.body.expenses[0].description).toBe('item 2');

    const thirdPage = await agent.get('/api/expenses?page=3&pageSize=2');
    expect(thirdPage.body.expenses).toHaveLength(1);
    expect(thirdPage.body.total).toBe(5);
  });

  it('returns the full list with no pagination fields when page is not requested', async () => {
    const agent = await newUser('nopage@example.com');
    await agent.post('/api/expenses').send({ amount: 10, description: 'a', category: 'food' });
    await agent.post('/api/expenses').send({ amount: 20, description: 'b', category: 'food' });

    const res = await agent.get('/api/expenses');
    expect(res.status).toBe(200);
    expect(res.body.expenses).toHaveLength(2);
    expect(res.body.total).toBeUndefined();
    expect(res.body.page).toBeUndefined();
  });

  it('rejects a personId that is not a valid id with a 400', async () => {
    const agent = await newUser('badperson@example.com');
    await agent.post('/api/expenses').send({ amount: 10, description: 'a', category: 'food' });

    const res = await agent.get('/api/expenses?personId=not-a-valid-id');
    expect(res.status).toBe(400);
  });

  it('rejects a minAmount or maxAmount that is not a number with a 400', async () => {
    const agent = await newUser('badamount@example.com');
    await agent.post('/api/expenses').send({ amount: 10, description: 'a', category: 'food' });

    const badMin = await agent.get('/api/expenses?minAmount=abc');
    expect(badMin.status).toBe(400);

    const badMax = await agent.get('/api/expenses?maxAmount=xyz');
    expect(badMax.status).toBe(400);
  });

  it('rejects a whitespace-only minAmount or maxAmount with a 400', async () => {
    const agent = await newUser('wsamount@example.com');
    await agent.post('/api/expenses').send({ amount: 10, description: 'a', category: 'food' });

    const badMin = await agent.get('/api/expenses?minAmount=%20');
    expect(badMin.status).toBe(400);

    const badMax = await agent.get('/api/expenses?maxAmount=%20');
    expect(badMax.status).toBe(400);
  });

  it('treats a truly empty minAmount or maxAmount as not provided', async () => {
    const agent = await newUser('emptyamount@example.com');
    await agent.post('/api/expenses').send({ amount: 10, description: 'a', category: 'food' });
    await agent.post('/api/expenses').send({ amount: 20, description: 'b', category: 'food' });

    const res = await agent.get('/api/expenses?minAmount=&maxAmount=');
    expect(res.status).toBe(200);
    expect(res.body.expenses).toHaveLength(2);
  });

  it('breaks ties on the expense id, newest-inserted first, when timestamps match exactly', async () => {
    const agent = await newUser('tiebreak@example.com');
    const createdAt = new Date().toISOString();
    for (let i = 0; i < 4; i += 1) {
      await agent.post('/api/expenses').send({
        amount: i + 1,
        description: `tied ${i}`,
        category: 'food',
        createdAt,
      });
    }

    const firstPage = await agent.get('/api/expenses?page=1&pageSize=2');
    const secondPage = await agent.get('/api/expenses?page=2&pageSize=2');
    const descriptions = [...firstPage.body.expenses, ...secondPage.body.expenses].map(
      (e: { description: string }) => e.description,
    );

    expect(descriptions).toEqual(['tied 3', 'tied 2', 'tied 1', 'tied 0']);
  });
});
