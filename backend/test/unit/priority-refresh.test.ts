import { expect, it, vi } from 'vitest';
import { createPriorityRefresh } from '../../src/orders/priority-refresh.js';

it('refreshes once per plant day', async () => {
  const refreshPriorities = vi.fn(async () => {});
  let date = '2026-03-10';
  const refresh = createPriorityRefresh({ repository: { refreshPriorities }, today: () => date });

  await refresh();
  await refresh();
  expect(refreshPriorities.mock.calls).toEqual([['2026-03-10']]);

  date = '2026-03-11';
  await refresh();
  expect(refreshPriorities.mock.calls).toEqual([['2026-03-10'], ['2026-03-11']]);
});

it('tries again after a failure', async () => {
  const refreshPriorities = vi
    .fn<(today: string) => Promise<void>>()
    .mockRejectedValueOnce(new Error('database is down'))
    .mockResolvedValue();
  const refresh = createPriorityRefresh({
    repository: { refreshPriorities },
    today: () => '2026-03-10',
  });

  await expect(refresh()).rejects.toThrow('database is down');
  await refresh();
  expect(refreshPriorities).toHaveBeenCalledTimes(2);
});
