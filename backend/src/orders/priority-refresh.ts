import type { Today } from '../lib/plant-date.js';
import type { OrderRepository } from './order.repository.js';

interface Dependencies {
  repository: Pick<OrderRepository, 'refreshPriorities'>;
  today: Today;
}

/**
 * Saved priority scores go out of date when a new day starts at the plant. Returns a function that
 * refreshes them once per day. It is cheap to call often, because on the same day it does nothing,
 * not even a query. After a failure the next call tries again.
 */
export function createPriorityRefresh({ repository, today }: Dependencies): () => Promise<void> {
  let refreshedFor: string | null = null;

  return async () => {
    const date = today();
    if (date === refreshedFor) return;
    await repository.refreshPriorities(date);
    refreshedFor = date;
  };
}
