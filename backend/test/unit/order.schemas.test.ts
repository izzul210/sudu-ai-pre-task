import { describe, expect, it } from 'vitest';
import { validate } from '../../src/lib/validate.js';
import { createOrderSchema, listOrdersSchema } from '../../src/orders/order.schemas.js';

describe('new order validation', () => {
  const valid = { productName: 'Valve body', quantity: 100, dueDate: '2026-03-20' };

  it('accepts a valid order and trims the product name', () => {
    expect(validate(createOrderSchema, { ...valid, productName: '  Valve body ' })).toEqual(valid);
  });

  it('drops fields a client may not set, such as the status', () => {
    expect(validate(createOrderSchema, { ...valid, status: 'Completed', id: 7 })).toEqual(valid);
  });

  it.each([
    ['a blank product name', { productName: '   ' }, 'productName'],
    ['a product name over 120 characters', { productName: 'x'.repeat(121) }, 'productName'],
    ['a quantity of zero', { quantity: 0 }, 'quantity'],
    ['a negative quantity', { quantity: -5 }, 'quantity'],
    ['a fractional quantity', { quantity: 1.5 }, 'quantity'],
    ['a quantity sent as text', { quantity: '100' }, 'quantity'],
    ['a quantity over one million', { quantity: 1_000_001 }, 'quantity'],
    ['a date that does not exist', { dueDate: '2026-02-30' }, 'dueDate'],
    ['a date in another format', { dueDate: '20/03/2026' }, 'dueDate'],
  ])('rejects %s', (_case, change, field) => {
    expect(() => validate(createOrderSchema, { ...valid, ...change })).toThrow(
      expect.objectContaining({ status: 400, details: [expect.objectContaining({ field })] }),
    );
  });

  it('names every missing field at once', () => {
    expect(() => validate(createOrderSchema, undefined)).toThrow(
      expect.objectContaining({
        details: [
          expect.objectContaining({ field: 'productName' }),
          expect.objectContaining({ field: 'quantity' }),
          expect.objectContaining({ field: 'dueDate' }),
        ],
      }),
    );
  });
});

describe('list query validation', () => {
  it('shows the first 20 orders by priority unless told otherwise', () => {
    expect(validate(listOrdersSchema, {})).toEqual({
      search: '',
      sort: '-priority',
      page: 1,
      pageSize: 20,
    });
  });

  it.each([
    ['an unknown sort, so no SQL can be injected', { sort: 'id; DROP TABLE orders' }],
    ['a page size over 100', { pageSize: '101' }],
    ['page zero', { page: '0' }],
    ['an unknown status', { status: 'Cancelled' }],
  ])('rejects %s', (_case, query) => {
    expect(() => validate(listOrdersSchema, query)).toThrow(
      expect.objectContaining({ status: 400 }),
    );
  });
});
