import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import type { Order } from '../src/api/types';
import OrderTable from '../src/components/OrderTable.vue';
import { buildOrder } from './build-order';

const mountTable = (orders: Order[], savingId: number | null = null) =>
  mount(OrderTable, { props: { orders, savingId } });

describe('OrderTable', () => {
  it('shows every required column for each order', () => {
    const table = mountTable([buildOrder(), buildOrder({ id: 13, productName: 'Flange' })]);

    const rows = table.findAll('tbody tr');
    expect(rows).toHaveLength(2);
    for (const text of ['PO-00012', 'Valve body', '1,200', 'Pending', '20 Mar 2026', '71', 'Medium']) {
      expect(rows[0]!.text()).toContain(text);
    }
  });

  it('marks overdue orders, but not completed ones', () => {
    const table = mountTable([
      buildOrder({ daysUntilDue: -3 }),
      buildOrder({ id: 13, daysUntilDue: -3, status: 'Completed', priorityScore: null }),
    ]);

    const [late, completed] = table.findAll('tbody tr');
    expect(late!.text()).toContain('3 days overdue');
    expect(completed!.text()).not.toContain('overdue');
  });

  it('offers one clearly named button per allowed step and reports the one pressed', async () => {
    const order = buildOrder({
      status: 'In Progress',
      allowedTransitions: ['Completed', 'Pending'],
    });
    const table = mountTable([order]);

    const buttons = table.findAll('button');
    expect(buttons.map((button) => button.attributes('aria-label'))).toEqual([
      'Move to pending PO-00012, Valve body',
      'Complete PO-00012, Valve body',
    ]);

    await buttons[1]!.trigger('click');
    expect(table.emitted('changeStatus')).toEqual([[order, 'Completed']]);
  });

  it('ignores clicks while a change is being saved', async () => {
    const table = mountTable([buildOrder()], 12);
    await table.get('button').trigger('click');
    expect(table.emitted('changeStatus')).toBeUndefined();
  });
});
