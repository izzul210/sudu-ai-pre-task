<script lang="ts">
export interface Toast {
  kind: 'success' | 'error';
  text: string;
  undo?: () => void;
}
</script>

<script setup lang="ts">
import { onUnmounted, watch } from 'vue';
import AppIcon from './AppIcon.vue';

const VISIBLE_MS = 8000;

const props = defineProps<{ toast: Toast | null }>();
const emit = defineEmits<{ dismiss: [] }>();

let timer: ReturnType<typeof setTimeout> | undefined;
const stopTimer = () => clearTimeout(timer);

/** Good news leaves by itself. Errors stay until they are dismissed. */
function startTimer() {
  stopTimer();
  if (props.toast?.kind === 'success') timer = setTimeout(() => emit('dismiss'), VISIBLE_MS);
}

watch(() => props.toast, startTimer, { immediate: true });
onUnmounted(stopTimer);
</script>

<!-- Both regions stay in the page while empty, because screen readers only announce changes to a
     region they already know about. Pointing at a message or focusing it keeps it open. -->
<template>
  <div
    class="toasts"
    @pointerenter="stopTimer"
    @pointerleave="startTimer"
    @focusin="stopTimer"
    @focusout="startTimer"
  >
    <div v-for="kind in ['success', 'error'] as const" :key="kind" :role="kind === 'error' ? 'alert' : 'status'">
      <div v-if="toast?.kind === kind" class="toast" :data-kind="kind">
        <AppIcon :name="kind === 'error' ? 'alert' : 'check'" class="mark" />
        <p>{{ toast.text }}</p>
        <button v-if="toast.undo" type="button" class="undo" @click="toast.undo()">Undo</button>
        <button type="button" class="dismiss" aria-label="Dismiss message" @click="emit('dismiss')">
          <AppIcon name="close" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.toasts {
  position: fixed;
  z-index: 10;
  right: 1rem;
  bottom: 1rem;
  left: 1rem;
  display: grid;
  justify-items: center;
  pointer-events: none;
}

.toast {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  max-width: 36rem;
  padding: 0.375rem 0.375rem 0.375rem 1rem;
  border-radius: var(--radius-large);
  background: var(--ink);
  color: #fff;
  box-shadow: 0 6px 24px rgb(35 40 43 / 30%);
  pointer-events: auto;
  animation: rise 0.2s ease-out;
}

.toast[data-kind='error'] {
  background: var(--signal-red);
}

.toast[data-kind='success'] .mark {
  color: var(--lamp-green);
}

p {
  padding: 0.375rem 0;
}

.undo,
.dismiss {
  min-width: 2.75rem;
  min-height: 2.75rem;
  border: 0;
  border-radius: var(--radius);
  background: none;
  color: inherit;
  cursor: pointer;
}

.undo {
  padding: 0 0.75rem;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

.dismiss {
  display: grid;
  place-items: center;
}

.undo:hover,
.dismiss:hover {
  background: rgb(255 255 255 / 14%);
}

.undo:focus-visible,
.dismiss:focus-visible {
  outline-color: #fff;
  outline-offset: -3px;
}

@keyframes rise {
  from {
    transform: translateY(0.75rem);
    opacity: 0;
  }
}
</style>
