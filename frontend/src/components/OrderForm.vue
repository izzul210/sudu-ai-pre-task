<script setup lang="ts">
import { nextTick, reactive, ref, useTemplateRef } from 'vue';
import { ApiError, toMessage } from '../api/http';
import type { Order } from '../api/types';
import { useOrdersStore } from '../stores/orders';
import { localToday } from '../utils/format';
import TextField from './TextField.vue';

const emit = defineEmits<{ created: [order: Order] }>();

type Field = 'productName' | 'quantity' | 'dueDate';

const orders = useOrdersStore();
const form = useTemplateRef('form');
const values = reactive<Record<Field, string>>({ productName: '', quantity: '', dueDate: '' });
const errors = ref<Partial<Record<Field, string>>>({});
const formError = ref<string | null>(null);
const isSaving = ref(false);

async function submit() {
  if (isSaving.value) return;

  formError.value = null;
  errors.value = findMistakes();
  if (Object.keys(errors.value).length > 0) return focusFirstMistake();

  isSaving.value = true;
  try {
    const order = await orders.create({
      productName: values.productName.trim(),
      quantity: Number(values.quantity),
      dueDate: values.dueDate,
    });
    Object.assign(values, { productName: '', quantity: '', dueDate: '' });
    emit('created', order);
  } catch (error) {
    showServerError(error);
  } finally {
    isSaving.value = false;
  }
}

/** Catches the common mistakes without a round trip. The API checks everything again. */
function findMistakes() {
  const mistakes: Partial<Record<Field, string>> = {};
  const quantity = Number(values.quantity);

  if (!values.productName.trim()) mistakes.productName = 'Enter a product name.';
  if (!values.quantity) mistakes.quantity = 'Enter a quantity.';
  else if (!Number.isInteger(quantity) || quantity < 1) {
    mistakes.quantity = 'Use a whole number greater than zero.';
  }
  if (!values.dueDate) mistakes.dueDate = 'Choose a due date.';
  return mistakes;
}

function showServerError(error: unknown) {
  const details = error instanceof ApiError ? error.details : [];
  if (details.length === 0) {
    formError.value = toMessage(error);
    return;
  }
  errors.value = Object.fromEntries(details.map(({ field, message }) => [field, message]));
  focusFirstMistake();
}

async function focusFirstMistake() {
  await nextTick();
  form.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}

</script>

<template>
  <form ref="form" class="form" novalidate @submit.prevent="submit">
    <TextField
      v-model="values.productName"
      autofocus
      label="Product name"
      :error="errors.productName"
      maxlength="120"
      required
      autocomplete="off"
    />
    <TextField
      v-model="values.quantity"
      label="Quantity"
      :error="errors.quantity"
      type="number"
      inputmode="numeric"
      min="1"
      step="1"
      required
    />
    <TextField
      v-model="values.dueDate"
      label="Due date"
      :error="errors.dueDate"
      type="date"
      :min="localToday()"
      required
    />
    <p class="hint">
      The order starts as Pending. Its priority is worked out from the quantity and due date.
    </p>

    <p v-if="formError" class="message message--error" role="alert">{{ formError }}</p>
    <button class="button button--primary" type="submit" :aria-disabled="isSaving">
      {{ isSaving ? 'Creating…' : 'Create order' }}
    </button>
  </form>
</template>

<style scoped>
.form {
  display: grid;
  gap: 1.125rem;
}

.hint {
  color: var(--ink-muted);
  font-size: 0.9375rem;
}
</style>
