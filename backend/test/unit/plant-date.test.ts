import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createToday } from '../../src/lib/plant-date.js';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

it("uses the plant's calendar day, not the server's", () => {
  vi.setSystemTime('2026-03-10T17:00:00Z'); // already 1 a.m. the next day in Kuala Lumpur

  expect(createToday('UTC')()).toBe('2026-03-10');
  expect(createToday('Asia/Kuala_Lumpur')()).toBe('2026-03-11');
});
