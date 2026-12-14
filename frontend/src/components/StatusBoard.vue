<script setup lang="ts">
import { computed } from 'vue';
import { ORDER_STATUSES, type OrderStatus } from '../api/types';
import { formatQuantity } from '../utils/format';
import StackLight from './StackLight.vue';

const props = defineProps<{
  counts: Record<OrderStatus, number>;
  selected: OrderStatus | null;
}>();
const emit = defineEmits<{ select: [status: OrderStatus | null] }>();

const tiles = computed(() => [
  {
    label: 'All orders',
    status: null,
    lit: ORDER_STATUSES,
    count: ORDER_STATUSES.reduce((sum, status) => sum + props.counts[status], 0),
  },
  ...ORDER_STATUSES.map((status) => ({
    label: status,
    status,
    lit: [status],
    count: props.counts[status],
  })),
]);
</script>

<!-- The figures are also the filter: pressing one shows only those orders. -->
<template>
  <div class="board" role="group" aria-label="Filter by status">
    <button
      v-for="{ label, status, lit, count } in tiles"
      :key="label"
      type="button"
      class="tile"
      :aria-pressed="selected === status"
      @click="emit('select', status)"
    >
      <!-- The space keeps screen readers from running the name and the figure together. -->
      <span class="name"><StackLight :lit="lit" /> {{ label }}</span>{{ ' ' }}
      <span class="count">{{ formatQuantity(count) }}</span>
    </button>
  </div>
</template>

<style scoped>
/* The gap shows the line colour behind the tiles, which draws the dividers in any layout. */
.board {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1px;
  border: 1px solid var(--line);
  border-radius: var(--radius-large);
  background: var(--line);
  box-shadow: var(--shadow);
}

.tile {
  position: relative;
  display: grid;
  gap: 0.25rem;
  padding: 0.75rem 1rem 0.875rem;
  border: 0;
  background: var(--surface);
  text-align: left;
  cursor: pointer;
}

.tile:hover {
  background: var(--surface-hover);
}

.tile:focus-visible {
  z-index: 1;
}

.tile::after {
  content: '';
  position: absolute;
  inset: auto 0 0;
  height: 3px;
}

.tile[aria-pressed='true']::after {
  background: var(--signal-blue);
}

.name {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--ink-muted);
}

.tile[aria-pressed='true'] .name {
  color: var(--ink);
  font-weight: 600;
}

.count {
  font-family: var(--font-label);
  font-size: 1.75rem;
  font-weight: 600;
  line-height: 1.1;
}

.tile:nth-child(1) {
  border-top-left-radius: calc(var(--radius-large) - 1px);
}

.tile:nth-child(2) {
  border-top-right-radius: calc(var(--radius-large) - 1px);
}

.tile:nth-child(3) {
  border-bottom-left-radius: calc(var(--radius-large) - 1px);
}

.tile:nth-child(4) {
  border-bottom-right-radius: calc(var(--radius-large) - 1px);
}

@media (min-width: 48rem) {
  .board {
    grid-template-columns: repeat(4, 1fr);
  }

  .tile {
    padding: 0.875rem 1.25rem 1rem;
  }

  .tile:nth-child(1) {
    border-radius: calc(var(--radius-large) - 1px) 0 0 calc(var(--radius-large) - 1px);
  }

  .tile:nth-child(2),
  .tile:nth-child(3) {
    border-radius: 0;
  }

  .tile:nth-child(4) {
    border-radius: 0 calc(var(--radius-large) - 1px) calc(var(--radius-large) - 1px) 0;
  }
}
</style>
