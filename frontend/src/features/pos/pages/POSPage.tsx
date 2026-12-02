import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useCart } from '../hooks/useCart';
import { Cart } from '../components/Cart';
import { ProductGrid } from '../components/ProductGrid';
import { PaymentModal } from '../components/PaymentModal';
import { BarcodeCameraModal } from '../components/BarcodeCameraModal';
import { ManualEntryModal, type ManualEntryProduct } from '../components/ManualEntryModal';
import { Card } from '../../../shared/ui/Card';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import { listAvailableProducts, lookupProductByBarcode, ProductLookup } from '../api/pos';
import { useAuth } from '../../auth/hooks/useAuth';
import { getSettings } from '../../settings/api/settings';
import { discountPercent } from '../lib/discounts';
import { useStockByProduct } from '../hooks/useStock';
import { VoiceReviewModal } from '../voice/VoiceReviewModal';
import type { ConfirmedLine } from '../voice/reviewLines';

interface ScanFeedback {
  type: 'success' | 'error';
  message: string;
}

type VoicePosProduct = ProductLookup & { stock: number };

export function POSPage() {
  const {
    items,
    addItem,
    addItems,
    removeItem,
    updateQuantity,
    updateDiscount,
    clearDiscount,
    clearCart,
    subtotal,
    discountTotal,
    total,
  } = useCart();
  const { user } = useAuth();
  const { getAvailable, stockById } = useStockByProduct();
  const { data: settings } = useQuery({ queryKey: ['settings'], queryFn: getSettings });
  const { data: posProducts = [] } = useQuery({
    queryKey: ['pos-products'],
    queryFn: () => listAvailableProducts(),
  });
  const [showPayment, setShowPayment] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [showVoice, setShowVoice] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);

  const voiceProducts = useMemo<VoicePosProduct[]>(
    () => posProducts.map((product) => ({ ...product, stock: stockById.get(product.id) ?? 0 })),
    [posProducts, stockById],
  );
  const cartQuantities = useMemo(
    () => Object.fromEntries(items.map((item) => [item.product_id, item.quantity])),
    [items],
  );

  const cashierLimit =
    user?.role === 'cashier' && settings
      ? parseFloat(settings.cashier_discount_limit || '0')
      : null;
  const currentDiscountPercent = discountPercent(subtotal, discountTotal);
  const discountLimitExceeded =
    cashierLimit !== null && currentDiscountPercent > cashierLimit + 0.001;

  const handleScan = useCallback(
    async (barcode: string) => {
      try {
        const product = await lookupProductByBarcode(barcode);
        const available = getAvailable(product.id);
        const inCart = items.find((item) => item.product_id === product.id)?.quantity ?? 0;
        if (inCart + 1 > available) {
          setFeedback({
            type: 'error',
            message: `Only ${available} item(s) of ${product.name} in stock`,
          });
          return;
        }
        addItem({
          product_id: product.id,
          name: product.name,
          quantity: 1,
          unit_price: product.selling_price,
          unit_cost: product.buying_cost,
        });
        setFeedback({ type: 'success', message: `Added ${product.name}` });
      } catch {
        setFeedback({ type: 'error', message: `No product found for barcode ${barcode}` });
      }
    },
    [addItem, getAvailable, items],
  );

  const handleVoiceConfirm = useCallback(
    (confirmed: ConfirmedLine<VoicePosProduct>[]) => {
      addItems(
        confirmed.map(({ product, quantity }) => ({
          product_id: product.id,
          name: product.name,
          quantity,
          unit_price: product.selling_price,
          unit_cost: product.buying_cost,
        })),
      );
      const units = confirmed.reduce((sum, line) => sum + line.quantity, 0);
      setFeedback({
        type: 'success',
        message: `Added ${units} unit${units === 1 ? '' : 's'} from voice entry`,
      });
    },
    [addItems],
  );

  const handleManualAdd = useCallback(
    (product: ManualEntryProduct, quantity: number): boolean => {
      const available = getAvailable(product.id);
      const inCart = items.find((item) => item.product_id === product.id)?.quantity ?? 0;
      const remaining = Math.max(available - inCart, 0);
      if (quantity < 1 || quantity > remaining) {
        setFeedback({
          type: 'error',
          message:
            remaining === 0
              ? `${product.name} has no stock left for this sale`
              : `Only ${remaining} of ${product.name} available for this sale`,
        });
        return false;
      }
      addItems([
        {
          product_id: product.id,
          name: product.name,
          quantity,
          unit_price: product.selling_price,
          unit_cost: product.buying_cost,
        },
      ]);
      setFeedback({ type: 'success', message: `Added ${quantity} × ${product.name}` });
      return true;
    },
    [addItems, getAvailable, items],
  );

  useBarcodeScanner({
    onScan: handleScan,
    enabled: !showPayment && !showCamera && !showVoice && !showManual,
  });

  const addProduct = useCallback(
    (product: ProductLookup) => {
      const available = getAvailable(product.id);
      const inCart = items.find((item) => item.product_id === product.id)?.quantity ?? 0;
      if (inCart + 1 > available) {
        setFeedback({
          type: 'error',
          message: `Only ${available} item(s) of ${product.name} in stock`,
        });
        return;
      }
      addItem({
        product_id: product.id,
        name: product.name,
        quantity: 1,
        unit_price: product.selling_price,
        unit_cost: product.buying_cost,
      });
    },
    [addItem, getAvailable, items],
  );

  const handleUpdateQuantity = useCallback(
    (productId: string, quantity: number) => {
      const available = getAvailable(productId);
      const item = items.find((entry) => entry.product_id === productId);
      if (quantity > available) {
        setFeedback({
          type: 'error',
          message: `Quantity for ${item?.name ?? 'product'} cannot be greater than the available stock`,
        });
        return;
      }
      updateQuantity(productId, quantity);
    },
    [getAvailable, items, updateQuantity],
  );

  useEffect(() => {
    if (!feedback) return;
    const id = setTimeout(() => setFeedback(null), 3000);
    return () => clearTimeout(id);
  }, [feedback]);

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-5 md:items-start lg:gap-6">
      <div className="space-y-4 md:col-span-3">
        <Card>
          {feedback && (
            <div
              className={`mb-3 rounded px-3 py-2 text-sm ${
                feedback.type === 'success'
                  ? 'bg-green-50 text-green-700'
                  : 'bg-red-50 text-red-700'
              }`}
              role="status"
            >
              {feedback.message}
            </div>
          )}
          <ProductGrid onSelect={addProduct} onScan={handleScan} />
          <p className="mt-3 text-xs text-surface-400">
            Speak the items, add them manually, tap a product, or scan a barcode.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setShowVoice(true)}
              className="btn-secondary w-full"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 18.75a6.75 6.75 0 006.75-6.75M12 18.75V21m0-2.25a6.75 6.75 0 01-6.75-6.75M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3z"
                />
              </svg>
              Voice entry
            </button>
            <button
              type="button"
              onClick={() => setShowManual(true)}
              className="btn-secondary w-full"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zM19.5 14.25v4.125A2.625 2.625 0 0116.875 21H5.625A2.625 2.625 0 013 18.375V7.125A2.625 2.625 0 015.625 4.5h4.125"
                />
              </svg>
              Manual entry
            </button>
            <button
              type="button"
              onClick={() => setShowCamera(true)}
              className="btn-secondary w-full"
            >
              Scan with camera
            </button>
          </div>
        </Card>
      </div>

      <div className="space-y-4 md:col-span-2 md:sticky md:top-20">
        <Card
          title="Current Sale"
          subtitle={
            items.length === 0
              ? '0 item(s)'
              : `${items.length} item(s) · ${items.reduce((sum, item) => sum + item.quantity, 0)} unit(s)`
          }
        >
          <Cart
            items={items}
            onUpdateQuantity={handleUpdateQuantity}
            onUpdateDiscount={updateDiscount}
            onClearDiscount={clearDiscount}
            onRemove={removeItem}
            maxQuantityByProduct={Object.fromEntries(
              items.map((item) => [item.product_id, getAvailable(item.product_id)]),
            )}
          />
          <div className="mt-4 space-y-1 border-t border-surface-100 pt-4">
            <div className="flex justify-between text-sm text-surface-500">
              <span>Subtotal</span>
              <span>UGX {subtotal.toFixed(2)}</span>
            </div>
            {discountTotal > 0 && (
              <div className="flex justify-between text-sm text-green-700">
                <span>Discount</span>
                <span>-UGX {discountTotal.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-semibold text-surface-600">
              <span>Total</span>
              <span>UGX {total.toFixed(2)}</span>
            </div>
          </div>
          {discountLimitExceeded && (
            <p className="mt-2 rounded bg-red-50 px-3 py-2 text-xs text-error">
              Cashiers can discount up to {cashierLimit?.toFixed(2)}% of a sale. This sale is at{' '}
              {currentDiscountPercent.toFixed(2)}%.
            </p>
          )}
          <div className="mt-4 flex flex-col gap-2 xl:flex-row">
            <button onClick={clearCart} disabled={items.length === 0} className="btn-secondary flex-1">
              Clear
            </button>
            <button
              onClick={() => setShowPayment(true)}
              disabled={items.length === 0 || discountLimitExceeded}
              className="btn-primary flex-1"
            >
              Charge UGX {total.toFixed(2)}
            </button>
          </div>
        </Card>
      </div>

      {showPayment && (
        <PaymentModal
          isOpen={showPayment}
          onClose={() => setShowPayment(false)}
          items={items}
          total={total}
          onComplete={() => {
            clearCart();
            setShowPayment(false);
          }}
        />
      )}

      <BarcodeCameraModal
        isOpen={showCamera}
        onClose={() => setShowCamera(false)}
        onDetected={handleScan}
      />

      <VoiceReviewModal
        isOpen={showVoice}
        products={voiceProducts}
        existingQuantities={cartQuantities}
        onClose={() => setShowVoice(false)}
        onConfirm={handleVoiceConfirm}
      />

      <ManualEntryModal
        isOpen={showManual}
        products={voiceProducts}
        existingQuantities={cartQuantities}
        onClose={() => setShowManual(false)}
        onAdd={handleManualAdd}
      />
    </div>
  );
}
