import { describe, expect, it } from 'vitest';
import { matchProducts, type VoiceProduct } from './matchProducts';

const products: VoiceProduct[] = [
  { id: '1', name: 'Bread', sku: 'BRD-01' },
  { id: '2', name: 'Brown Bread 600g', sku: 'BRD-02' },
  { id: '3', name: 'Sugar 1kg', sku: 'SGR-01' },
  { id: '4', name: 'Soap Bar', sku: 'SOP-01' },
  { id: '5', name: 'Fanta 500ml', sku: 'FNT-05' },
  { id: '6', name: 'Fanta 300ml', sku: 'FNT-03' },
  { id: '7', name: 'Old Stock Item', isActive: false },
];

describe('matchProducts', () => {
  it('matches an exact name confidently', () => {
    const r = matchProducts('bread', products);
    expect(r.status).toBe('matched');
    expect(r.best?.id).toBe('1');
  });

  it('handles plurals', () => {
    expect(matchProducts('soaps', products).best?.id).toBe('4');
  });

  it('tolerates a small misspelling', () => {
    expect(matchProducts('shugar', products).best?.id).toBe('3');
  });

  it('matches by SKU', () => {
    expect(matchProducts('SGR-01', products).best?.id).toBe('3');
  });

  it('is ambiguous when several products fit equally', () => {
    const r = matchProducts('fanta', products);
    expect(r.status).toBe('ambiguous');
    expect(r.best).toBeNull();
    expect(r.candidates.map((c) => c.product.id).sort()).toEqual(['5', '6']);
  });

  it('is unmatched for unknown names', () => {
    const r = matchProducts('helicopter', products);
    expect(r.status).toBe('unmatched');
    expect(r.candidates).toEqual([]);
  });

  it('never suggests inactive products', () => {
    const r = matchProducts('old stock item', products);
    expect(r.candidates.some((c) => c.product.id === '7')).toBe(false);
  });
});
