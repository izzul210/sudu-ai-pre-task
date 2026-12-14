import { defineStore } from 'pinia';
import { toMessage } from '../api/http';
import * as api from '../api/orders';
import type { NewOrder, Order, OrderQuery, OrderStatus } from '../api/types';

const DEFAULT_QUERY: OrderQuery = { status: null, search: '', sort: '-priority', page: 1 };

// Typing quickly sends several requests at once. Only the newest may update the page, or a slow old
// answer could replace a newer one.
let latestLoad = 0;

export const useOrdersStore = defineStore('orders', {
  state: () => ({
    orders: [] as Order[],
    counts: { Pending: 0, 'In Progress': 0, Completed: 0 } as Record<OrderStatus, number>,
    total: 0,
    pageSize: 20,
    query: { ...DEFAULT_QUERY },
    hasLoaded: false,
    isLoading: false,
    loadError: null as string | null,
    /** The order whose status is being saved. */
    savingId: null as number | null,
  }),

  getters: {
    pageCount: (state) => Math.max(1, Math.ceil(state.total / state.pageSize)),
    isFiltered: (state) => state.query.status !== null || state.query.search !== '',
  },

  actions: {
    async load(): Promise<void> {
      const thisLoad = ++latestLoad;
      this.isLoading = true;
      this.loadError = null;

      try {
        const { data, meta } = await api.listOrders(this.query);
        if (thisLoad !== latestLoad) return;

        this.orders = data;
        this.counts = meta.counts;
        this.total = meta.total;
        this.pageSize = meta.pageSize;
        this.hasLoaded = true;
      } catch (error) {
        if (thisLoad === latestLoad) this.loadError = toMessage(error);
      } finally {
        if (thisLoad === latestLoad) this.isLoading = false;
      }

      // The last order on the last page may just have left the current filter.
      if (thisLoad === latestLoad && !this.loadError && this.query.page > this.pageCount) {
        await this.goToPage(this.pageCount);
      }
    },

    async setFilters(filters: Partial<Omit<OrderQuery, 'page'>>): Promise<void> {
      this.query = { ...this.query, ...filters, page: 1 };
      await this.load();
    },

    async clearFilters(): Promise<void> {
      await this.setFilters({ status: null, search: '' });
    },

    async goToPage(page: number): Promise<void> {
      this.query.page = page;
      await this.load();
    },

    async create(input: NewOrder): Promise<Order> {
      const order = await api.createOrder(input);
      await this.load();
      return order;
    },

    /** Reloads even after a failure, because a conflict means the page is out of date. */
    async changeStatus(id: number, status: OrderStatus): Promise<Order> {
      this.savingId = id;
      try {
        return await api.updateOrderStatus(id, status);
      } finally {
        await this.load();
        this.savingId = null;
      }
    },
  },
});
