import type {
  BudgetDto,
  CustomCategoryDto,
  ExpenseDto,
  PersonDto,
  RecurringDto,
  SplitDto,
  UserDto,
  CategoryKey,
} from '@ledgr/shared';
import { toCategoryKey } from '@ledgr/shared';
import type { UserDoc } from '../models/User';
import type { ExpenseDoc } from '../models/Expense';
import type { PersonDoc } from '../models/Person';
import type { SplitDoc } from '../models/Split';
import type { BudgetDoc } from '../models/Budget';
import type { RecurringDoc } from '../models/RecurringExpense';
import type { CustomCategoryDoc } from '../models/CustomCategory';

const id = (v: { toString(): string }): string => v.toString();
const iso = (d: Date): string => new Date(d).toISOString();
const isoOrNull = (d: Date | null | undefined): string | null => (d ? iso(d) : null);

export function toUserDto(u: UserDoc): UserDto {
  const s = u.settings ?? {};
  return {
    id: id(u._id),
    email: u.email,
    name: u.name,
    onboarded: Boolean(u.onboardedAt),
    settings: {
      currencyCode: s.currencyCode ?? 'INR',
      themeMode: (s.themeMode ?? 'system') as UserDto['settings']['themeMode'],
      reminderEnabled: s.reminderEnabled ?? false,
      reminderTime: s.reminderTime ?? '20:00',
      timezone: s.timezone ?? 'UTC',
    },
    createdAt: iso((u as UserDoc & { createdAt: Date }).createdAt ?? new Date()),
  };
}

export function toExpenseDto(e: ExpenseDoc): ExpenseDto {
  return {
    id: id(e._id),
    amount: e.amount,
    description: e.description,
    category: toCategoryKey(e.category),
    customCategoryKey: e.customCategoryKey ?? null,
    createdAt: iso(e.createdAt),
    imageUrl: e.imageUrl ?? null,
    recurringId: e.recurringId ? id(e.recurringId) : null,
    recurringPeriod: e.recurringPeriod ?? null,
  };
}

export function toPersonDto(p: PersonDoc): PersonDto {
  return { id: id(p._id), name: p.name, createdAt: iso(p.createdAt) };
}

export function toSplitDto(s: SplitDoc): SplitDto {
  return {
    id: id(s._id),
    expenseId: id(s.expenseId),
    personId: id(s.personId),
    personName: s.personName,
    totalAmount: s.totalAmount,
    splitAmount: s.splitAmount,
    description: s.description,
    category: s.category,
    createdAt: iso(s.createdAt),
  };
}

export function toBudgetDto(b: BudgetDoc): BudgetDto {
  return {
    id: id(b._id),
    amount: b.amount,
    startDate: iso(b.startDate),
    endDate: iso(b.endDate),
    createdAt: iso(b.createdAt),
  };
}

export function toRecurringDto(r: RecurringDoc): RecurringDto {
  return {
    id: id(r._id),
    amount: r.amount,
    description: r.description,
    category: toCategoryKey(r.category) as CategoryKey,
    customCategoryKey: r.customCategoryKey ?? null,
    dayOfMonth: r.dayOfMonth,
    isActive: r.isActive ?? true,
    createdAt: iso(r.createdAt),
    lastLoggedAt: isoOrNull(r.lastLoggedAt),
  };
}

export function toCustomCategoryDto(c: CustomCategoryDoc): CustomCategoryDto {
  return {
    key: c.key,
    name: c.name,
    icon: c.icon,
    color: c.color,
    createdAt: iso(c.createdAt),
  };
}
