import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../src/api/http';
import * as api from '../src/api/orders';
import OrderForm from '../src/components/OrderForm.vue';
import { buildOrder } from './build-order';

vi.mock('../src/api/orders');

beforeEach(() => {
  vi.resetAllMocks();
  setActivePinia(createPinia());
  vi.mocked(api.listOrders).mockResolvedValue({
    data: [],
    meta: { page: 1, pageSize: 20, total: 0, counts: { Pending: 0, 'In Progress': 0, Completed: 0 } },
  });
});

async function submitForm(productName: string, quantity: string, dueDate: string) {
  const form = mount(OrderForm);
  const [nameInput, quantityInput, dateInput] = form.findAll('input');
  await nameInput!.setValue(productName);
  await quantityInput!.setValue(quantity);
  await dateInput!.setValue(dueDate);
  await form.trigger('submit');
  await flushPromises();
  return form;
}

const invalidFields = (form: Awaited<ReturnType<typeof submitForm>>) =>
  form.findAll('input').map((input) => input.attributes('aria-invalid') === 'true');

describe('OrderForm', () => {
  it('sends the order, reports it and clears the form', async () => {
    const created = buildOrder();
    vi.mocked(api.createOrder).mockResolvedValue(created);

    const form = await submitForm(' Valve body ', '1200', '2026-03-20');

    expect(api.createOrder).toHaveBeenCalledWith({
      productName: 'Valve body',
      quantity: 1200,
      dueDate: '2026-03-20',
    });
    expect(form.emitted('created')).toEqual([[created]]);
    expect(form.findAll('input').map((input) => input.element.value)).toEqual(['', '', '']);
  });

  it('points out empty fields without calling the API', async () => {
    const form = await submitForm('', '', '');
    expect(invalidFields(form)).toEqual([true, true, true]);
    expect(api.createOrder).not.toHaveBeenCalled();
  });

  it.each(['0', '-5', '1.5'])('rejects a quantity of %s', async (quantity) => {
    const form = await submitForm('Valve body', quantity, '2026-03-20');
    expect(invalidFields(form)).toEqual([false, true, false]);
    expect(api.createOrder).not.toHaveBeenCalled();
  });

  it('shows an error from the API next to its field and keeps what was typed', async () => {
    vi.mocked(api.createOrder).mockRejectedValue(
      new ApiError(400, 'Invalid', [{ field: 'dueDate', message: 'Due date cannot be in the past.' }]),
    );

    const form = await submitForm('Valve body', '1200', '2026-03-01');

    expect(invalidFields(form)).toEqual([false, false, true]);
    expect(form.text()).toContain('Due date cannot be in the past.');
    expect(form.find('input').element.value).toBe('Valve body');
  });
});
