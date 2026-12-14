<script setup lang="ts">
import { useTemplateRef } from 'vue';
import type { Order, OrderStatus } from '../api/types';
import {
  describeAction,
  describeDueDate,
  formatDate,
  formatOrderId,
  formatQuantity,
} from '../utils/format';
import PriorityMeter from './PriorityMeter.vue';
import StackLight from './StackLight.vue';

const props = defineProps<{
  orders: Order[];
  savingId: number | null;
  /** The order that was just created or changed, pointed out because sorting may have moved it. */
  highlightedId?: number | null;
}>();
const emit = defineEmits<{ changeStatus: [order: Order, status: OrderStatus] }>();

const body = useTemplateRef('body');

const isOverdue = (order: Order) => order.status !== 'Completed' && order.daysUntilDue < 0;

/** The API lists the step forward first. On screen it goes last, at the edge where the eye lands. */
const stepsFor = (order: Order) => [...order.allowedTransitions].reverse();

function changeStatus(order: Order, status: OrderStatus) {
  if (props.savingId === null) emit('changeStatus', order, status);
}

/** Moves focus to an order's main button. Returns false when the order is not on this page. */
function focusOrder(id: number): boolean {
  const button = body.value?.querySelector<HTMLElement>(
    `[data-order="${id}"] button:last-child`,
  );
  button?.focus();
  return Boolean(button);
}

defineExpose({ focusOrder });
</script>

<!-- On narrow screens each row is laid out as a card. Changing `display` makes browsers forget that
     this is a table, so the roles are spelled out for screen readers. -->
<template>
  <table class="table" role="table" aria-label="Production orders">
    <thead role="rowgroup">
      <tr role="row">
        <th role="columnheader" scope="col">Order ID</th>
        <th role="columnheader" scope="col">Product name</th>
        <th role="columnheader" scope="col" class="number">Quantity</th>
        <th role="columnheader" scope="col" class="status-cell">Status</th>
        <th role="columnheader" scope="col">Due date</th>
        <th role="columnheader" scope="col">Priority</th>
        <th role="columnheader" scope="col" class="actions">Change status</th>
      </tr>
    </thead>
    <tbody ref="body" role="rowgroup">
      <tr
        v-for="order in orders"
        :key="order.id"
        role="row"
        :data-order="order.id"
        :class="{ highlighted: order.id === highlightedId }"
      >
        <td role="cell" class="id">{{ formatOrderId(order.id) }}</td>
        <td role="cell" class="product">{{ order.productName }}</td>
        <td role="cell" class="number" data-label="Quantity">
          {{ formatQuantity(order.quantity) }}
        </td>
        <td role="cell" class="status-cell" data-label="Status">
          <span class="status"><StackLight :lit="[order.status]" /> {{ order.status }}</span>
        </td>
        <td role="cell" data-label="Due date">
          <span class="due">
            <span class="date">{{ formatDate(order.dueDate) }}</span>
            <span v-if="describeDueDate(order)" class="relative" :class="{ overdue: isOverdue(order) }">
              {{ describeDueDate(order) }}
            </span>
          </span>
        </td>
        <td role="cell" data-label="Priority">
          <PriorityMeter :score="order.priorityScore" :level="order.priorityLevel" />
        </td>
        <td role="cell" class="actions">
          <span class="buttons">
            <button
              v-for="status in stepsFor(order)"
              :key="status"
              type="button"
              class="button"
              :aria-disabled="savingId === order.id"
              :aria-label="`${describeAction(order.status, status)} ${formatOrderId(order.id)}, ${order.productName}`"
              @click="changeStatus(order, status)"
            >
              {{ describeAction(order.status, status) }}
            </button>
          </span>
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 0.9375rem;
}

th {
  position: sticky;
  z-index: 1;
  top: 0;
  padding: 0.625rem 0.75rem;
  border-block: 1px solid var(--line);
  background: var(--surface-hover);
  color: var(--ink-muted);
  font-family: var(--font-label);
  font-weight: 600;
  text-align: left;
  white-space: nowrap;
}

td {
  height: 3.75rem;
  padding: 0.375rem 0.75rem;
  border-bottom: 1px solid var(--line);
}

th:first-child,
td:first-child {
  padding-left: 1.25rem;
}

th:last-child,
td:last-child {
  padding-right: 1.25rem;
}

.id {
  color: var(--ink-muted);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.product {
  font-weight: 500;
  overflow-wrap: anywhere;
}

.number {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.status {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  white-space: nowrap;
}

.due {
  display: grid;
  line-height: 1.35;
  white-space: nowrap;
}

.relative {
  color: var(--ink-muted);
  font-size: 0.875rem;
}

.overdue {
  color: var(--signal-red);
  font-weight: 600;
}

/* One clear next step per row. The step back stays quiet. */
.buttons {
  display: flex;
  justify-content: flex-end;
  gap: 0.25rem;
}

.buttons .button {
  min-height: 2.25rem;
  padding: 0 0.75rem;
  border-color: transparent;
  background: none;
  color: var(--ink-muted);
}

.buttons .button:hover {
  border-color: var(--line-strong);
  color: var(--ink);
}

.buttons .button:last-child {
  min-width: 5.75rem;
  border-color: var(--signal-blue);
  background: var(--surface);
  color: var(--signal-blue);
}

.buttons .button:last-child:hover {
  background: var(--signal-blue);
  color: #fff;
}

@media (pointer: coarse) {
  .buttons .button {
    min-height: 2.75rem;
  }
}

@media (min-width: 64rem) {
  .actions {
    text-align: right;
  }

  .status-cell {
    padding-left: 2rem;
  }

  tbody tr:hover td {
    background: var(--surface-hover);
  }

  .highlighted td {
    animation: highlight 2.5s ease-out;
  }
}

@keyframes highlight {
  from {
    background: #cfe3f1;
  }
}

/* Tablets and phones: each order becomes a card. */
@media (max-width: 63.99rem) {
  .table,
  tbody {
    display: block;
  }

  thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  tbody {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
    gap: 0.75rem;
  }

  tr {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 1rem;
    border: 1px solid var(--line);
    border-radius: var(--radius-large);
    background: var(--surface);
    box-shadow: var(--shadow);
  }

  .highlighted {
    animation: highlight 2.5s ease-out;
  }

  td,
  td:first-child,
  td:last-child {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 1rem;
    height: auto;
    padding: 0;
    border: 0;
  }

  td[data-label]::before {
    content: attr(data-label);
    color: var(--ink-muted);
  }

  .product {
    margin-top: -0.375rem;
    font-size: 1.125rem;
    font-weight: 600;
  }

  .due {
    justify-items: end;
  }

  td.actions {
    margin-top: auto;
    padding-top: 0.5rem;
  }

  .buttons {
    flex: 1;
  }

  .buttons .button {
    flex: 1;
  }
}
</style>
