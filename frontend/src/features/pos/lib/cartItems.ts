import type { CartItem } from '../api/pos';

function normaliseQuantity(quantity: number): number {
  if (!Number.isFinite(quantity) || quantity < 1) return 1;
  return Math.floor(quantity);
}

/**
 * Adds incoming cart items to the current sale, merging lines for the same product.
 * Existing discounts are kept when a line is merged.
 */
export function mergeCartItems(current: CartItem[], incoming: CartItem[]): CartItem[] {
  if (incoming.length === 0) return current;

  const next = current.map((item) => ({ ...item }));
  for (const item of incoming) {
    const quantity = normaliseQuantity(item.quantity);
    const index = next.findIndex((entry) => entry.product_id === item.product_id);
    if (index >= 0) {
      const existing = next[index]!;
      next[index] = { ...existing, quantity: existing.quantity + quantity };
    } else {
      next.push({ ...item, quantity });
    }
  }
  return next;
}
