import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../src/api/http';
import * as api from '../src/api/orders';
import type { Order, OrderPage } from '../src/api/types';
import { useOrdersStore } from '../src/stores/orders';
import { buildOrder } from './build-order';

vi.mock('../src/api/orders');

const page = (data: Order[], total = data.length): OrderPage => ({
  data,
  meta: { page: 1, pageSize: 20, total, counts: { Pending: total, 'In Progress': 0, Completed: 0 } },
});

beforeEach(() => {
  vi.resetAllMocks();
  setActivePinia(createPinia());
});

describe('orders store', () => {
  it('ignores a slow old answer that arrives after a newer one', async () => {
    let answerFirst!: (value: OrderPage) => void;
    vi.mocked(api.listOrders)
      .mockReturnValueOnce(new Promise((resolve) => (answerFirst = resolve)))
      .mockResolvedValueOnce(page([buildOrder({ productName: 'New result' })]));

    const orders = useOrdersStore();
    const first = orders.setFilters({ search: 'n' });
    await orders.setFilters({ search: 'new' });
    answerFirst(page([buildOrder({ productName: 'Old result' })]));
    await first;

    expect(orders.orders.map((order) => order.productName)).toEqual(['New result']);
  });

  it('goes back to page 1 when a filter changes', async () => {
    vi.mocked(api.listOrders).mockResolvedValue(page([buildOrder()], 100));
    const orders = useOrdersStore();
    await orders.load();
    await orders.goToPage(3);

    await orders.setFilters({ status: 'Pending' });

    expect(api.listOrders).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'Pending', page: 1 }),
    );
  });

  it('moves back a page when the last page has become empty', async () => {
    vi.mocked(api.listOrders).mockImplementation(async (query) =>
      query.page === 2 ? page([], 20) : page([buildOrder()], 20),
    );
    const orders = useOrdersStore();

    await orders.goToPage(2);

    expect(orders.query.page).toBe(1);
    expect(orders.orders).toHaveLength(1);
  });

  it('refreshes the list when a status change is refused', async () => {
    vi.mocked(api.updateOrderStatus).mockRejectedValue(new ApiError(409, 'Someone else changed it'));
    vi.mocked(api.listOrders).mockResolvedValue(page([buildOrder({ status: 'In Progress' })]));
    const orders = useOrdersStore();

    await expect(orders.changeStatus(12, 'In Progress')).rejects.toThrow('Someone else changed it');

    expect(orders.orders[0]!.status).toBe('In Progress');
    expect(orders.savingId).toBeNull();
  });

  it('keeps the message when loading fails', async () => {
    vi.mocked(api.listOrders).mockRejectedValue(new ApiError(0, 'The server cannot be reached.'));
    const orders = useOrdersStore();
    await orders.load();
    expect(orders.loadError).toBe('The server cannot be reached.');
    expect(orders.isLoading).toBe(false);
  });
});
