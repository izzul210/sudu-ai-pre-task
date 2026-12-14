<script setup lang="ts">
import type { Order } from '../api/types';

defineProps<{ score: Order['priorityScore']; level: Order['priorityLevel'] }>();
</script>

<template>
  <span v-if="score === null" class="none">
    <span aria-hidden="true">–</span><span class="visually-hidden">No priority</span>
  </span>
  <span v-else class="priority" :data-level="level">
    <span class="text">
      <span>{{ level }}</span> <span class="score">{{ score }}</span>
    </span>
    <span class="track" aria-hidden="true">
      <span class="fill" :style="{ width: `${score}%` }" />
    </span>
  </span>
</template>

<style scoped>
.none {
  color: var(--ink-muted);
}

/* Grey on purpose: colour is kept for status and for overdue orders. */
.priority {
  display: inline-grid;
  gap: 0.25rem;
  width: 6rem;
  --fill: #8a9496;
}

.priority[data-level='High'] {
  --fill: var(--ink);
  font-weight: 600;
}

.text {
  display: flex;
  justify-content: space-between;
  line-height: 1.3;
}

.score {
  font-variant-numeric: tabular-nums;
}

.track {
  height: 0.25rem;
  border-radius: 2px;
  background: var(--line);
}

.fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--fill);
}
</style>
