import { useEffect, useMemo, useState } from 'react';
import { Modal } from '../../../shared/ui/Modal';
import { Button } from '../../../shared/ui/Button';
import { ProductLookup } from '../api/pos';
import { filterProducts } from '../lib/productFilter';
import { formatMoney } from '../../../shared/utils/money';

export type ManualEntryProduct = ProductLookup & { stock: number };

interface ManualEntryModalProps {
  isOpen: boolean;
  /** Catalogue products with the quantity currently on hand. */
  products: ManualEntryProduct[];
  /** Quantity of each product already in the current sale. */
  existingQuantities?: Record<string, number>;
  onClose: () => void;
  /** Return false when the line is rejected (for example, not enough stock). */
  onAdd: (product: ManualEntryProduct, quantity: number) => boolean;
}

const MAX_VISIBLE_PRODUCTS = 50;

function availableFor(product: ManualEntryProduct, existingQuantities: Record<string, number>) {
  return Math.max(product.stock - (existingQuantities[product.id] ?? 0), 0);
}

export function ManualEntryModal({
  isOpen,
  products,
  existingQuantities = {},
  onClose,
  onAdd,
}: ManualEntryModalProps) {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);

  const filtered = useMemo(
    () => filterProducts(products, query, null).slice(0, MAX_VISIBLE_PRODUCTS),
    [products, query],
  );
  const selected = useMemo(
    () => products.find((product) => product.id === selectedId) ?? null,
    [products, selectedId],
  );
  const remaining = selected ? availableFor(selected, existingQuantities) : 0;

  useEffect(() => {
    if (isOpen) return;
    setQuery('');
    setSelectedId(null);
    setQuantity('1');
    setError(null);
    setAdded(null);
  }, [isOpen]);

  const selectProduct = (product: ManualEntryProduct) => {
    setSelectedId(product.id);
    setQuantity('1');
    setError(null);
    setAdded(null);
  };

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const term = query.trim().toLowerCase();
    if (!term) return;
    const exact = products.find(
      (product) =>
        product.sku.toLowerCase() === term || (product.barcode ?? '').toLowerCase() === term,
    );
    const match = exact ?? (filtered.length === 1 ? filtered[0] : null);
    if (match) selectProduct(match);
  };

  const handleAdd = () => {
    if (!selected) {
      setError('Choose a product first.');
      return;
    }
    const parsed = Number.parseInt(quantity, 10);
    if (!Number.isInteger(parsed) || parsed < 1) {
      setError('Enter a whole number of 1 or more.');
      return;
    }
    if (parsed > remaining) {
      setError(
        remaining === 0
          ? `${selected.name} has no stock left for this sale.`
          : `Only ${remaining} of ${selected.name} available for this sale.`,
      );
      return;
    }
    if (!onAdd(selected, parsed)) {
      setError(`Could not add ${selected.name}. Check the available stock.`);
      return;
    }

    setAdded(`Added ${parsed} × ${selected.name}`);
    setError(null);
    setQuery('');
    setSelectedId(null);
    setQuantity('1');
  };

  const footer = (
    <Button variant="secondary" onClick={onClose}>
      Done
    </Button>
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Manual sale entry" size="lg" footer={footer}>
      <div className="space-y-4">
        <div>
          <label htmlFor="manual-entry-search" className="label">
            Find a product
          </label>
          <input
            id="manual-entry-search"
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setError(null);
              setAdded(null);
            }}
            onKeyDown={handleSearchKeyDown}
            placeholder="Type a name, SKU or barcode, then press Enter"
            className="input"
            aria-label="Search products for manual entry"
          />
          <p className="mt-1 text-xs text-surface-400">
            Press Enter on an exact SKU or barcode to select it. You can also tap a product below.
          </p>
        </div>

        <div className="max-h-64 overflow-y-auto rounded-lg border border-surface-200">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-surface-400">
              No products match your search.
            </p>
          ) : (
            <ul className="divide-y divide-surface-100" aria-label="Products">
              {filtered.map((product) => {
                const available = availableFor(product, existingQuantities);
                const isSelected = product.id === selectedId;
                return (
                  <li key={product.id}>
                    <button
                      type="button"
                      onClick={() => selectProduct(product)}
                      aria-pressed={isSelected}
                      className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors ${
                        isSelected ? 'bg-primary-50' : 'bg-white hover:bg-surface-50'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-surface-700">
                          {product.name}
                        </span>
                        <span className="block text-xs text-surface-400">
                          {product.sku}
                          {product.barcode ? ` · ${product.barcode}` : ''}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-sm font-semibold text-primary-600">
                          {formatMoney(product.selling_price)}
                        </span>
                        <span
                          className={`block text-xs ${
                            available === 0 ? 'text-error' : 'text-surface-400'
                          }`}
                        >
                          {available === 0 ? 'No stock left' : `${available} available`}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="sm:w-32">
            <label htmlFor="manual-entry-quantity" className="label">
              Quantity
            </label>
            <input
              id="manual-entry-quantity"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={quantity}
              onChange={(event) => {
                setQuantity(event.target.value);
                setError(null);
              }}
              className="input"
              aria-label="Quantity for manual entry"
            />
          </div>
          <Button
            type="button"
            onClick={handleAdd}
            disabled={!selected || remaining === 0}
            className="sm:mb-0"
          >
            Add to sale
          </Button>
          {selected && (
            <p className="text-sm text-surface-500 sm:pb-2">
              {selected.name} · {remaining} available for this sale
            </p>
          )}
        </div>

        {added && (
          <p role="status" className="rounded bg-green-50 px-3 py-2 text-sm text-green-700">
            {added}
          </p>
        )}
        {error && (
          <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
