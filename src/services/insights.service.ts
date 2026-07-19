import { CATEGORIES, formatCurrency, isCategoryKey } from '@ledgr/shared';
import { addDays, localParts, startOfLocalDay } from '../lib/datetime';
import {
  getCategoryTotals,
  getCountInRange,
  getDailyExpenses,
  getTotalInRange,
} from './expense.service';
import { getActiveBudget } from './budget.service';

const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_NAMES = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function categoryName(key: string): string {
  if (isCategoryKey(key)) return CATEGORIES[key].displayName;
  return key.charAt(0).toUpperCase() + key.slice(1);
}

/**
 * Generate up to 3 smart tips — faithful port of
 * `ExpenseController.generateInsights` (expense_controller.dart:703).
 */
export async function generateInsights(
  userId: string,
  currencyCode: string,
  tzOffset: number,
  now: Date = new Date(),
): Promise<string[]> {
  const insights: string[] = [];
  const today = startOfLocalDay(now, tzOffset);
  const todayWeekday = localParts(today, tzOffset).weekday; // 1=Mon..7=Sun
  const nowHour = localParts(now, tzOffset).hour;

  const weekStart = new Date(today.getTime() - (todayWeekday - 1) * DAY_MS);
  const lastWeekStart = new Date(weekStart.getTime() - 7 * DAY_MS);
  const tomorrow = new Date(today.getTime() + DAY_MS);

  // This week vs last week
  const thisWeekSpent = await getTotalInRange(userId, weekStart, tomorrow);
  const lastWeekSpent = await getTotalInRange(userId, lastWeekStart, weekStart);

  if (lastWeekSpent > 0 && thisWeekSpent > 0) {
    const pct = Math.round(((thisWeekSpent - lastWeekSpent) / lastWeekSpent) * 100);
    if (pct > 15) {
      insights.push(`Spending is up ${pct}% this week compared to last week.`);
    } else if (pct < -15) {
      insights.push(`Great job! Spending is down ${-pct}% this week vs last week.`);
    }
  }

  // Category spike: this week vs last week
  const thisWeekCats = await getCategoryTotals(userId, weekStart, tomorrow);
  const lastWeekCats = await getCategoryTotals(userId, lastWeekStart, weekStart);
  for (const cat of Object.keys(thisWeekCats)) {
    const thisVal = thisWeekCats[cat] ?? 0;
    const lastVal = lastWeekCats[cat] ?? 0;
    if (lastVal > 10 && thisVal > lastVal * 1.3) {
      const pct = Math.round(((thisVal - lastVal) / lastVal) * 100);
      insights.push(`${categoryName(cat)} spending is up ${pct}% this week.`);
      break; // only the top category change
    }
  }

  // Budget pace projection
  const budget = await getActiveBudget(userId);
  if (budget) {
    const budgetStart = new Date(budget.startDate);
    const budgetEnd = new Date(budget.endDate);
    const totalDays = Math.floor((budgetEnd.getTime() - budgetStart.getTime()) / DAY_MS) + 1;
    const elapsed = Math.floor((today.getTime() - budgetStart.getTime()) / DAY_MS) + 1;

    if (elapsed > 3 && elapsed < totalDays) {
      const spentSoFar = await getTotalInRange(userId, budgetStart, tomorrow);
      const dailyRate = spentSoFar / elapsed;
      const projected = dailyRate * totalDays;

      if (projected > budget.amount * 1.1) {
        const overBy = formatCurrency(projected - budget.amount, currencyCode, { compact: true });
        const daysLeft = totalDays - elapsed;
        insights.push(
          `At this pace, you'll exceed your budget by ${overBy} with ${daysLeft} days left.`,
        );
      } else if (projected < budget.amount * 0.8) {
        const saved = formatCurrency(budget.amount - projected, currencyCode, { compact: true });
        insights.push(`You're well under budget — on track to save ${saved}.`);
      }
    }
  }

  // No-spend nudge (evening only)
  const todayCount = await getCountInRange(userId, today, tomorrow);
  if (todayCount === 0 && nowHour >= 18) {
    insights.push('No expenses logged today — did you forget to track something?');
  }

  // Biggest spending day pattern (last 28 days)
  const dailySpend = await getDailyExpenses(userId, new Date(today.getTime() - 28 * DAY_MS), tomorrow, tzOffset);
  const dayKeys = Object.keys(dailySpend);
  if (dayKeys.length >= 7) {
    const dayTotals = new Map<number, number>();
    const dayCounts = new Map<number, number>();
    for (const key of dayKeys) {
      const [y, m, d] = key.split('-').map(Number);
      const jsDay = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
      const wd = jsDay === 0 ? 7 : jsDay;
      dayTotals.set(wd, (dayTotals.get(wd) ?? 0) + (dailySpend[key] ?? 0));
      dayCounts.set(wd, (dayCounts.get(wd) ?? 0) + 1);
    }
    let biggestDay: number | null = null;
    let biggestAvg = 0;
    for (const [wd, total] of dayTotals) {
      const avg = total / (dayCounts.get(wd) ?? 1);
      if (avg > biggestAvg) {
        biggestAvg = avg;
        biggestDay = wd;
      }
    }
    if (biggestDay != null && insights.length < 3) {
      insights.push(`Your biggest spending day is usually ${DAY_NAMES[biggestDay]}.`);
    }
  }

  return insights.slice(0, 3);
}
