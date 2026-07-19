import { describe, expect, it } from 'vitest';
import {
  categorize,
  formatCurrency,
  formatAmountInput,
  parseAmount,
  formatAmount,
  groupExpensesByDay,
  type ExpenseDto,
} from '@ledgr/shared';

describe('formatCurrency', () => {
  it('renders the symbol with two decimals by default', () => {
    expect(formatCurrency(12.5, 'USD')).toBe('$12.50');
    expect(formatCurrency(1000, 'INR')).toBe('₹1000.00');
  });

  it('drops decimals for JPY and KRW', () => {
    expect(formatCurrency(1200.6, 'JPY')).toBe('¥1201');
    expect(formatCurrency(5000, 'KRW')).toBe('₩5000');
  });

  it('applies compact Indian suffixes', () => {
    expect(formatCurrency(1500, 'INR', { compact: true })).toBe('₹1.5k');
    expect(formatCurrency(250000, 'INR', { compact: true })).toBe('₹2.5L');
    expect(formatCurrency(15000000, 'INR', { compact: true })).toBe('₹1.5Cr');
  });

  it('handles signs', () => {
    expect(formatCurrency(-40, 'USD')).toBe('-$40.00');
    expect(formatCurrency(40, 'USD', { showSign: true })).toBe('+$40.00');
  });

  it('falls back to INR for unknown codes', () => {
    expect(formatCurrency(10, 'ZZZ')).toBe('₹10.00');
  });
});

describe('categorize', () => {
  it('detects categories by keyword', () => {
    expect(categorize('lunch at the cafe')).toBe('food');
    expect(categorize('uber ride home')).toBe('transport');
    expect(categorize('netflix subscription')).toBe('bills');
    expect(categorize('random thing')).toBe('other');
  });

  it('matches on word boundaries', () => {
    expect(categorize('gastronomy')).toBe('other'); // not "gas"
  });
});

describe('amount input', () => {
  it('groups thousands as you type', () => {
    expect(formatAmountInput('1250')).toBe('1,250');
    expect(formatAmountInput('1250.5')).toBe('1,250.5');
  });

  it('limits to two decimals and one dot', () => {
    expect(formatAmountInput('12.999')).toBe('12.99');
    expect(formatAmountInput('12.3.4')).toBe('12.34');
  });

  it('parses and formats round-trip', () => {
    expect(parseAmount('1,250.50')).toBe(1250.5);
    expect(parseAmount('')).toBeNull();
    expect(formatAmount(1250)).toBe('1,250');
    expect(formatAmount(1250.5)).toBe('1,250.50');
  });
});

describe('groupExpensesByDay', () => {
  const now = new Date('2026-07-20T12:00:00Z');
  const mk = (id: string, iso: string): ExpenseDto => ({
    id,
    amount: 10,
    description: 'x',
    category: 'other',
    customCategoryKey: null,
    createdAt: iso,
    imageUrl: null,
    recurringId: null,
    recurringPeriod: null,
  });

  it('buckets into Today / Yesterday / dated labels, preserving order', () => {
    const groups = groupExpensesByDay(
      [
        mk('a', '2026-07-20T09:00:00'),
        mk('b', '2026-07-19T22:00:00'),
        mk('c', '2026-07-10T08:00:00'),
      ],
      now,
    );
    expect(groups.map((g) => g.label)).toEqual(['Today', 'Yesterday', 'Jul 10']);
    expect(groups[0]!.items).toHaveLength(1);
  });
});
