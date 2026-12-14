import type { Order, OrderStatus } from '../api/types';

const wholeNumber = new Intl.NumberFormat('en-GB');
// Due dates are calendar days, so they are read and written as UTC to keep them from shifting.
const calendarDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });

export const formatOrderId = (id: number): string => `PO-${String(id).padStart(5, '0')}`;

export const formatQuantity = (quantity: number): string => wholeNumber.format(quantity);

export const formatDate = (date: string): string => calendarDate.format(new Date(date));

/** "3 days overdue", "Due today", "In 5 days". Empty once the order is completed. */
export function describeDueDate({ status, daysUntilDue }: Order): string {
  if (status === 'Completed') return '';
  if (daysUntilDue === 0) return 'Due today';
  if (daysUntilDue === 1) return 'Tomorrow';
  if (daysUntilDue > 1) return `In ${daysUntilDue} days`;
  return daysUntilDue === -1 ? '1 day overdue' : `${-daysUntilDue} days overdue`;
}

/** Today in the browser's time zone as YYYY-MM-DD, for the date picker. The API has the final say. */
export const localToday = (): string => new Intl.DateTimeFormat('en-CA').format(new Date());

const ACTION_LABELS: Record<OrderStatus, Partial<Record<OrderStatus, string>>> = {
  Pending: { 'In Progress': 'Start' },
  'In Progress': { Completed: 'Complete', Pending: 'Move to pending' },
  Completed: { 'In Progress': 'Reopen' },
};

/** What the button that moves an order between two statuses should say. */
export const describeAction = (from: OrderStatus, to: OrderStatus): string =>
  ACTION_LABELS[from][to] ?? `Move to ${to}`;
