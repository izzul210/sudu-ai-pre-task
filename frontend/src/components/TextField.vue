<script setup lang="ts">
import { useId } from 'vue';

defineProps<{ label: string; error?: string }>();
defineOptions({ inheritAttrs: false });

const value = defineModel<string>({ required: true });
const id = useId();
</script>

<template>
  <div>
    <label class="label" :for="id">{{ label }}</label>
    <!-- Other attributes, such as type and min, go to the input. -->
    <input
      v-bind="$attrs"
      :id="id"
      class="control"
      :value="value"
      :aria-invalid="error ? true : undefined"
      :aria-describedby="error ? `${id}-error` : undefined"
      @input="value = ($event.target as HTMLInputElement).value"
    />
    <p v-if="error" :id="`${id}-error`" class="error">{{ error }}</p>
  </div>
</template>

<style scoped>
.error {
  margin-top: 0.25rem;
  color: var(--signal-red);
  font-size: 0.875rem;
}
</style>
