<script setup lang="ts">
import { computed } from 'vue';
import { formatQuantity } from '../utils/format';
import AppIcon from './AppIcon.vue';

const props = defineProps<{ page: number; pageCount: number; pageSize: number; total: number }>();
const emit = defineEmits<{ change: [page: number] }>();

const first = computed(() => (props.page - 1) * props.pageSize + 1);
const last = computed(() => Math.min(props.page * props.pageSize, props.total));

// aria-disabled keeps a button focusable when the first or last page is reached.
function goTo(page: number) {
  if (page >= 1 && page <= props.pageCount) emit('change', page);
}
</script>

<template>
  <nav class="pagination" aria-label="Pages of orders">
    <p>
      Showing {{ formatQuantity(first) }} to {{ formatQuantity(last) }} of
      {{ formatQuantity(total) }}
    </p>
    <div v-if="pageCount > 1" class="buttons">
      <span aria-current="page">
        Page {{ formatQuantity(page) }} of {{ formatQuantity(pageCount) }}
      </span>
      <button type="button" class="button" :aria-disabled="page <= 1" @click="goTo(page - 1)">
        <AppIcon name="previous" /> Previous
      </button>
      <button type="button" class="button" :aria-disabled="page >= pageCount" @click="goTo(page + 1)">
        Next <AppIcon name="next" />
      </button>
    </div>
  </nav>
</template>

<style scoped>
.pagination,
.buttons {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.pagination {
  justify-content: space-between;
  color: var(--ink-muted);
  font-variant-numeric: tabular-nums;
}

.buttons span {
  margin-right: 0.5rem;
}

.button {
  color: var(--ink);
}
</style>
