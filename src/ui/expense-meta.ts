import type { IconName } from '@/ui/icon';

import type { ExpenseCategory } from '@/model/types';

import type { ColorName } from './theme';

export const EXPENSE_META: Record<ExpenseCategory, { label: string; icon: IconName; color: ColorName }> = {
  fuel: { label: 'Fuel', icon: 'fuelpump.fill', color: 'orange' },
  service: { label: 'Service', icon: 'wrench.and.screwdriver.fill', color: 'blue' },
  insurance: { label: 'Insurance', icon: 'checkmark.shield.fill', color: 'indigo' },
  toll: { label: 'Toll', icon: 'road.lanes', color: 'teal' },
  parking: { label: 'Parking', icon: 'parkingsign', color: 'purple' },
  wash: { label: 'Wash', icon: 'drop.fill', color: 'teal' },
  repair: { label: 'Repair', icon: 'hammer.fill', color: 'red' },
  accessories: { label: 'Accessories', icon: 'bag.fill', color: 'pink' },
  other: { label: 'Other', icon: 'ellipsis.circle.fill', color: 'gray' },
};

/** Expense categories in picker order (fuel has its own form). */
export const EXPENSE_CATEGORIES: Exclude<ExpenseCategory, 'fuel'>[] = [
  'service',
  'toll',
  'parking',
  'wash',
  'insurance',
  'repair',
  'accessories',
  'other',
];
