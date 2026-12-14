<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue';
import type { SortOption } from '../api/types';
import { useOrdersStore } from '../stores/orders';
import AppIcon from './AppIcon.vue';

const SEARCH_DELAY_MS = 250;

const SORT_LABELS: Record<SortOption, string> = {
  '-priority': 'Highest priority',
  dueDate: 'Earliest due date',
  '-quantity': 'Largest quantity',
  '-id': 'Newest order',
};

const orders = useOrdersStore();
const search = ref(orders.query.search);
let searchTimer: ReturnType<typeof setTimeout> | undefined;

// Waits for a pause in typing, so a word does not become one request per letter.
watch(search, (text) => {
  clearTimeout(searchTimer);
  if (text.trim() === orders.query.search) return;
  searchTimer = setTimeout(() => orders.setFilters({ search: text.trim() }), SEARCH_DELAY_MS);
});

// Follows "Clear filters", which changes the search from outside this component.
watch(
  () => orders.query.search,
  (text) => {
    if (text !== search.value.trim()) search.value = text;
  },
);

onUnmounted(() => clearTimeout(searchTimer));

function changeSort(event: Event) {
  orders.setFilters({ sort: (event.target as HTMLSelectElement).value as SortOption });
}
</script>

<template>
  <div class="toolbar">
    <div class="search">
      <label class="visually-hidden" for="search">Search products</label>
      <AppIcon name="search" class="search-icon" />
      <input
        id="search"
        v-model="search"
        class="control"
        type="search"
        placeholder="Search products"
        maxlength="120"
      />
    </div>

    <div class="sort">
      <label for="sort">Sort by</label>
      <select id="sort" class="control" :value="orders.query.sort" @change="changeSort">
        <option v-for="(label, option) in SORT_LABELS" :key="option" :value="option">
          {{ label }}
        </option>
      </select>
    </div>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1rem;
}

.search {
  position: relative;
  flex: 1 1 14rem;
  max-width: 24rem;
}

.search-icon {
  position: absolute;
  top: 50%;
  left: 0.75rem;
  color: var(--ink-muted);
  transform: translateY(-50%);
  pointer-events: none;
}

.search .control {
  padding-left: 2.5rem;
}

.sort {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  color: var(--ink-muted);
  white-space: nowrap;
}

.sort .control {
  width: auto;
}

@media (max-width: 47.99rem) {
  .search {
    flex-basis: 100%;
    max-width: none;
  }

  .sort,
  .sort .control {
    flex: 1;
  }
}
</style>
