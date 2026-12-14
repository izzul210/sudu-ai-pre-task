<script setup lang="ts">
import { useId, useTemplateRef } from 'vue';
import AppIcon from './AppIcon.vue';

defineProps<{ title: string }>();

const dialog = useTemplateRef('dialog');
const titleId = useId();

const open = () => dialog.value?.showModal();
const close = () => dialog.value?.close();

defineExpose({ open, close });
</script>

<!-- A native dialog, so the browser keeps focus inside, closes it on Escape and returns focus to the
     button that opened it. The content stays in place while closed, so nothing typed is lost. -->
<template>
  <dialog ref="dialog" class="panel" :aria-labelledby="titleId" @pointerdown.self="close">
    <div class="body">
      <div class="top">
        <h2 :id="titleId">{{ title }}</h2>
        <button type="button" class="close" aria-label="Close" @click="close">
          <AppIcon name="close" />
        </button>
      </div>
      <slot />
    </div>
  </dialog>
</template>

<style scoped>
.panel {
  width: min(100%, 27rem);
  max-width: none;
  height: 100dvh;
  max-height: none;
  margin: 0 0 0 auto;
  padding: 0;
  border: 0;
  background: var(--surface);
  color: inherit;
  box-shadow: -8px 0 32px rgb(35 40 43 / 18%);
}

.panel[open] {
  animation: slide-in 0.2s ease-out;
}

.panel::backdrop {
  background: rgb(35 40 43 / 45%);
}

.body {
  display: grid;
  align-content: start;
  gap: 1.5rem;
  min-height: 100%;
  padding: 1.25rem 1.5rem 2rem;
}

.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

h2 {
  font-size: 1.375rem;
}

.close {
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  margin-right: -0.75rem;
  border: 0;
  border-radius: var(--radius);
  background: none;
  cursor: pointer;
}

.close:hover {
  background: var(--page);
}

@keyframes slide-in {
  from {
    transform: translateX(2rem);
    opacity: 0;
  }
}
</style>
