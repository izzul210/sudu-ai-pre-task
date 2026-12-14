import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ToastMessage, { type Toast } from '../src/components/ToastMessage.vue';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const mountToast = (toast: Toast) => mount(ToastMessage, { props: { toast } });

describe('ToastMessage', () => {
  it('lets good news leave by itself', () => {
    const message = mountToast({ kind: 'success', text: 'PO-00012 is now In Progress.' });
    expect(message.get('[role="status"]').text()).toContain('PO-00012 is now In Progress.');

    vi.advanceTimersByTime(60_000);
    expect(message.emitted('dismiss')).toHaveLength(1);
  });

  it('keeps an error until it is dismissed', async () => {
    const message = mountToast({ kind: 'error', text: 'PO-00012 was not changed.' });
    expect(message.get('[role="alert"]').text()).toContain('PO-00012 was not changed.');

    vi.advanceTimersByTime(60_000);
    expect(message.emitted('dismiss')).toBeUndefined();

    await message.get('[aria-label="Dismiss message"]').trigger('click');
    expect(message.emitted('dismiss')).toHaveLength(1);
  });

  it('stays open while someone is pointing at it, for example to press Undo', async () => {
    const undo = vi.fn();
    const message = mountToast({ kind: 'success', text: 'Changed.', undo });

    await message.trigger('pointerenter');
    vi.advanceTimersByTime(60_000);
    expect(message.emitted('dismiss')).toBeUndefined();

    await message.get('.undo').trigger('click');
    expect(undo).toHaveBeenCalledOnce();
  });
});
