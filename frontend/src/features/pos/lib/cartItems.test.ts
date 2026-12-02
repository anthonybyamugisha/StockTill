import { describe, expect, it } from 'vitest';
import type { CartItem } from '../api/pos';
import { mergeCartItems } from './cartItems';

function item(overrides: Partial<CartItem> = {}): CartItem {
  return {
    product_id: 'p1',
    name: 'Bread',
    quantity: 1,
    unit_price: '5000.00',
    unit_cost: '3000.00',
    ...overrides,
  };
}

describe('mergeCartItems', () => {
  it('adds the requested quantity for a new product', () => {
    const result = mergeCartItems([], [item({ quantity: 5 })]);
    expect(result).toHaveLength(1);
    expect(result[0]?.quantity).toBe(5);
  });

  it('adds to the quantity of a product already in the cart', () => {
    const result = mergeCartItems([item({ quantity: 2 })], [item({ quantity: 3 })]);
    expect(result).toHaveLength(1);
    expect(result[0]?.quantity).toBe(5);
  });

  it('merges duplicate products inside the incoming batch', () => {
    const result = mergeCartItems([], [item({ quantity: 2 }), item({ quantity: 4 })]);
    expect(result[0]?.quantity).toBe(6);
  });

  it('keeps an existing line discount when adding more units', () => {
    const result = mergeCartItems(
      [item({ quantity: 1, discount_type: 'percentage', discount_value: '10' })],
      [item({ quantity: 2 })],
    );
    expect(result[0]?.quantity).toBe(3);
    expect(result[0]?.discount_type).toBe('percentage');
    expect(result[0]?.discount_value).toBe('10');
  });

  it('does not mutate the current cart', () => {
    const current = [item({ quantity: 2 })];
    mergeCartItems(current, [item({ quantity: 3 })]);
    expect(current[0]?.quantity).toBe(2);
  });

  it('treats missing or invalid quantities as one', () => {
    const result = mergeCartItems([], [item({ quantity: Number.NaN })]);
    expect(result[0]?.quantity).toBe(1);
  });
});
