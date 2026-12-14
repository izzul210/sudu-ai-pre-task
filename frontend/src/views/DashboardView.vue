<script setup lang="ts">
import { nextTick, onMounted, ref, shallowRef, useTemplateRef } from 'vue';
import { toMessage } from '../api/http';
import type { Order, OrderStatus } from '../api/types';
import AppHeader from '../components/AppHeader.vue';
import AppIcon from '../components/AppIcon.vue';
import OrderForm from '../components/OrderForm.vue';
import OrderTable from '../components/OrderTable.vue';
import OrderToolbar from '../components/OrderToolbar.vue';
import PaginationNav from '../components/PaginationNav.vue';
import SidePanel from '../components/SidePanel.vue';
import StatusBoard from '../components/StatusBoard.vue';
import ToastMessage, { type Toast } from '../components/ToastMessage.vue';
import { useOrdersStore } from '../stores/orders';
import { formatOrderId } from '../utils/format';

const orders = useOrdersStore();

const newOrderPanel = useTemplateRef('newOrderPanel');
const table = useTemplateRef('table');
const results = useTemplateRef('results');

const toast = shallowRef<Toast | null>(null);
const highlightedId = ref<number | null>(null);

onMounted(() => {
  orders.$reset(); // never show what a previous user was looking at
  orders.load();
});

function finishCreating(order: Order) {
  newOrderPanel.value?.close();
  highlightedId.value = order.id;
  toast.value = {
    kind: 'success',
    text: `${formatOrderId(order.id)} created with ${order.priorityLevel?.toLowerCase()} priority.`,
  };
}

async function changeStatus(order: Order, status: OrderStatus) {
  toast.value = null;
  highlightedId.value = null;
  try {
    const updated = await orders.changeStatus(order.id, status);
    highlightedId.value = order.id;
    toast.value = {
      kind: 'success',
      text: `${formatOrderId(order.id)} is now ${status}.`,
      undo: () => changeStatus(updated, order.status), // every step can be reversed
    };
  } catch (error) {
    toast.value = {
      kind: 'error',
      text: `${formatOrderId(order.id)} was not changed. ${toMessage(error)}`,
    };
  }

  // The pressed button is gone and the order may have moved, so put keyboard focus back near it.
  await nextTick();
  if (!table.value?.focusOrder(order.id)) results.value?.focus();
}
</script>

<template>
  <AppHeader />

  <main class="page">
    <div class="heading">
      <h1>Production orders</h1>
      <button
        type="button"
        class="button button--primary"
        aria-haspopup="dialog"
        @click="newOrderPanel?.open()"
      >
        <AppIcon name="plus" /> New order
      </button>
    </div>

    <StatusBoard
      :counts="orders.counts"
      :selected="orders.query.status"
      @select="(status) => orders.setFilters({ status })"
    />

    <section
      ref="results"
      class="results"
      tabindex="-1"
      aria-label="Orders"
      :aria-busy="orders.isLoading"
    >
      <OrderToolbar class="toolbar" />

      <div v-if="orders.loadError" class="notice" role="alert">
        <p>{{ orders.loadError }}</p>
        <button type="button" class="button" @click="orders.load()">Try again</button>
      </div>

      <p v-else-if="!orders.hasLoaded" class="notice">Loading orders…</p>

      <div v-else-if="orders.orders.length === 0 && orders.isFiltered" class="notice">
        <p>No orders match these filters.</p>
        <button type="button" class="button" @click="orders.clearFilters()">Clear filters</button>
      </div>

      <p v-else-if="orders.orders.length === 0" class="notice">
        No orders yet. Press “New order” to add the first one.
      </p>

      <template v-else>
        <OrderTable
          ref="table"
          class="orders"
          :orders="orders.orders"
          :saving-id="orders.savingId"
          :highlighted-id="highlightedId"
          @change-status="changeStatus"
        />
        <PaginationNav
          class="pages"
          :page="orders.query.page"
          :page-count="orders.pageCount"
          :page-size="orders.pageSize"
          :total="orders.total"
          @change="orders.goToPage"
        />
      </template>
    </section>

    <p class="footnote">
      Priority runs from 0 to 100: 60% how soon the order is due, 40% how large it is. Overdue orders
      are always high.
    </p>
  </main>

  <SidePanel ref="newOrderPanel" title="New production order">
    <OrderForm @created="finishCreating" />
  </SidePanel>

  <ToastMessage :toast="toast" @dismiss="toast = null" />
</template>

<style scoped>
.page {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.25rem;
  max-width: 84rem;
  margin: 0 auto;
  /* Room at the bottom, so a message never hides the last row for good. */
  padding: 1.75rem var(--gutter) 6rem;
}

.heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

h1 {
  font-size: clamp(1.5rem, 1.2rem + 1.4vw, 1.875rem);
}

.results {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1rem;
}

/* Old rows stay in place while new ones load, and only fade if that takes a moment. */
.orders {
  transition: opacity 0.15s;
}

.results[aria-busy='true'] .orders {
  opacity: 0.55;
  transition-delay: 0.2s;
}

.notice {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 0.75rem;
  min-height: 16rem;
  padding: 2rem 1rem;
  text-align: center;
}

.footnote {
  color: var(--ink-muted);
  font-size: 0.875rem;
}

/* With room for a real table, the tools, rows and paging form one surface. */
@media (min-width: 64rem) {
  .results {
    gap: 0;
    border: 1px solid var(--line);
    border-radius: var(--radius-large);
    background: var(--surface);
    box-shadow: var(--shadow);
  }

  .toolbar {
    padding: 0.875rem 1.25rem;
  }

  .pages {
    min-height: 4rem;
    padding: 0.75rem 1.25rem;
  }
}
</style>
