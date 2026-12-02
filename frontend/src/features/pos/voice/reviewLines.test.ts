import { describe, expect, it } from 'vitest';
import type { VoiceProduct } from './matchProducts';
import { parseUtterance } from './parseUtterance';
import { mergeConfirmed, toReviewLines, validateLines } from './reviewLines';

const products: VoiceProduct[] = [
  { id: '1', name: 'Bread', stock: 10 },
  { id: '3', name: 'Sugar 1kg', stock: 2 },
  { id: '5', name: 'Fanta 500ml', stock: 8 },
  { id: '6', name: 'Fanta 300ml', stock: 8 },
];

const lines = (text: string) => toReviewLines(parseUtterance(text), products);

describe('review lines', () => {
  it('pre-selects confident matches only', () => {
    const [bread, fanta, unknown] = lines('two bread and one fanta and one helicopter');
    expect(bread?.productId).toBe('1');
    expect(fanta?.productId).toBeNull(); // ambiguous: cashier must choose
    expect(unknown?.productId).toBeNull();
  });

  it('blocks confirmation until every line has a product', () => {
    const issues = validateLines(lines('two bread and one helicopter'), products);
    expect(Object.keys(issues)).toHaveLength(1);
  });

  it('flags quantities above available stock', () => {
    const l = lines('five sugar');
    expect(Object.values(validateLines(l, products))[0]).toBe('Only 2 in stock.');
  });

  it('counts duplicate products together against stock', () => {
    const l = lines('two sugar and one sugar');
    expect(Object.keys(validateLines(l, products))).toHaveLength(2);
  });

  it('counts quantities already in the cart against stock', () => {
    const l = lines('two bread');
    expect(Object.values(validateLines(l, products, { '1': 9 }))[0]).toBe('Only 10 in stock.');
  });

  it('allows a voice line that exactly fills the remaining stock', () => {
    const l = lines('two bread');
    expect(validateLines(l, products, { '1': 8 })).toEqual({});
  });

  it('rejects invalid quantities', () => {
    const l = lines('two bread');
    l[0]!.quantity = 0;
    expect(Object.values(validateLines(l, products))[0]).toMatch(/whole number/);
  });

  it('accepts a clean review and merges duplicates', () => {
    const l = lines('two bread and three bread');
    expect(validateLines(l, products)).toEqual({});
    const merged = mergeConfirmed(l, products);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.quantity).toBe(5);
  });
});
