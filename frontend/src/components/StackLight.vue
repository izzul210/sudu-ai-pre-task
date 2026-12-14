<script setup lang="ts">
import { ORDER_STATUSES, type OrderStatus } from '../api/types';

defineProps<{ lit: readonly OrderStatus[] }>();
</script>

<!-- The signal light found on factory machines, one lamp per status. Always shown next to the name of
     the status, and the lit position differs too, so nothing depends on seeing colour. Its size
     follows the font size. -->
<template>
  <span class="stack" aria-hidden="true">
    <span
      v-for="status in ORDER_STATUSES"
      :key="status"
      class="lamp"
      :data-lit="lit.includes(status) ? status : undefined"
    />
  </span>
</template>

<style scoped>
.stack {
  display: inline-flex;
  flex: none;
  gap: 0.125em;
  padding: 0.125em;
  border-radius: 0.1875em;
  background: var(--cabinet);
}

.lamp {
  width: 0.5em;
  height: 0.75em;
  border-radius: 0.0625em;
  background: var(--lamp-off);
}

.lamp[data-lit='Pending'] {
  background: var(--lamp-yellow);
}

.lamp[data-lit='In Progress'] {
  background: var(--lamp-blue);
}

.lamp[data-lit='Completed'] {
  background: var(--lamp-green);
}
</style>
