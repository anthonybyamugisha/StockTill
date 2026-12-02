import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ManualEntryModal, type ManualEntryProduct } from './ManualEntryModal';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const products: ManualEntryProduct[] = [
  {
    id: '1',
    name: 'Bread',
    sku: 'BRD-01',
    barcode: '111111',
    selling_price: '5000.00',
    buying_cost: '3000.00',
    category_id: null,
    minimum_stock_level: 0,
    image_url: null,
    stock: 10,
  },
  {
    id: '2',
    name: 'Sugar 1kg',
    sku: 'SGR-01',
    barcode: '222222',
    selling_price: '4000.00',
    buying_cost: '3200.00',
    category_id: null,
    minimum_stock_level: 0,
    image_url: null,
    stock: 2,
  },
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

async function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  await act(async () => {
    setter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function render(existingQuantities?: Record<string, number>) {
  const onAdd = vi.fn(() => true);
  await act(async () => {
    root.render(
      <ManualEntryModal
        isOpen
        products={products}
        existingQuantities={existingQuantities}
        onClose={vi.fn()}
        onAdd={onAdd}
      />,
    );
  });
  return onAdd;
}

describe('ManualEntryModal', () => {
  it('adds a selected product with the typed quantity', async () => {
    const onAdd = await render();

    await click(findButton('Bread'));
    const quantity = container.querySelector<HTMLInputElement>(
      'input[aria-label="Quantity for manual entry"]',
    )!;
    await setInputValue(quantity, '3');
    await click(findButton('Add to sale'));

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd).toHaveBeenCalledWith(products[0], 3);
    expect(container.textContent).toContain('Added 3 × Bread');
  });

  it('blocks a quantity above the stock left after cart items', async () => {
    const onAdd = await render({ '1': 9 });

    await click(findButton('Bread'));
    const quantity = container.querySelector<HTMLInputElement>(
      'input[aria-label="Quantity for manual entry"]',
    )!;
    await setInputValue(quantity, '2');
    await click(findButton('Add to sale'));

    expect(onAdd).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Only 1 of Bread available for this sale.');
  });

  it('selects a product when an exact barcode is entered', async () => {
    const onAdd = await render();
    const search = container.querySelector<HTMLInputElement>(
      'input[aria-label="Search products for manual entry"]',
    )!;

    await setInputValue(search, '222222');
    await act(async () => {
      search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    await click(findButton('Add to sale'));

    expect(onAdd).toHaveBeenCalledWith(products[1], 1);
  });
});
