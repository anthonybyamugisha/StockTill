import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { VoiceReviewModal } from './VoiceReviewModal';
import { FakeSpeechRecognizer } from './fakeSpeechRecognizer';
import type { VoiceProduct } from './matchProducts';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const products: VoiceProduct[] = [
  { id: '1', name: 'Bread', sku: 'BRD-01', stock: 10 },
  { id: '3', name: 'Sugar 1kg', sku: 'SGR-01', stock: 4 },
];

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function findButton(text: string): HTMLButtonElement {
  const button = [...container.querySelectorAll('button')].find((entry) =>
    entry.textContent?.includes(text),
  );
  if (!button) throw new Error(`Button "${text}" not found`);
  return button;
}

async function click(element: HTMLElement) {
  await act(async () => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

describe('VoiceReviewModal', () => {
  it('turns speech into review lines and confirms the requested quantities', async () => {
    const recognizer = new FakeSpeechRecognizer();
    const onConfirm = vi.fn();
    const onClose = vi.fn();

    await act(async () => {
      root.render(
        <VoiceReviewModal
          isOpen
          products={products}
          onClose={onClose}
          onConfirm={onConfirm}
          recognizer={recognizer}
        />,
      );
    });

    await click(findButton('Speak items'));
    await act(async () => recognizer.say('two bread and three sugar'));

    const quantityInputs = [...container.querySelectorAll<HTMLInputElement>('input[type="number"]')];
    expect(quantityInputs.map((input) => input.value)).toEqual(['2', '3']);

    const productSelects = [...container.querySelectorAll<HTMLSelectElement>('select')];
    expect(productSelects.map((select) => select.value)).toEqual(['1', '3']);

    const confirm = findButton('Add 5 units to cart');
    expect(confirm.disabled).toBe(false);
    await click(confirm);

    expect(onConfirm).toHaveBeenCalledTimes(1);
    const confirmed = onConfirm.mock.calls[0]?.[0] as Array<{ product: VoiceProduct; quantity: number }>;
    expect(confirmed.map((line) => [line.product.id, line.quantity])).toEqual([
      ['1', 2],
      ['3', 3],
    ]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('blocks confirmation when the current cart leaves too little stock', async () => {
    const recognizer = new FakeSpeechRecognizer();
    const onConfirm = vi.fn();

    await act(async () => {
      root.render(
        <VoiceReviewModal
          isOpen
          products={products}
          existingQuantities={{ '1': 9 }}
          onClose={vi.fn()}
          onConfirm={onConfirm}
          recognizer={recognizer}
        />,
      );
    });

    await click(findButton('Speak items'));
    await act(async () => recognizer.say('two bread'));

    expect(container.textContent).toContain('Only 10 in stock.');
    expect(findButton('Add 2 units to cart').disabled).toBe(true);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
