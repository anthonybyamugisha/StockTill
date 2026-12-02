import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WebSpeechRecognizer, type SpeechRecognizerPort } from './speechRecognizer';
import { parseUtterance } from './parseUtterance';
import type { VoiceProduct } from './matchProducts';
import { mergeConfirmed, toReviewLines, validateLines, type ConfirmedLine, type ReviewLine } from './reviewLines';
import { Modal } from '../../../shared/ui/Modal';
import { Badge } from '../../../shared/ui/Badge';
import { Button } from '../../../shared/ui/Button';

interface VoiceReviewModalProps<P extends VoiceProduct> {
  isOpen: boolean;
  /** The catalogue already loaded by the POS screen. */
  products: P[];
  /** Quantity of each product already in the current sale. */
  existingQuantities?: Record<string, number>;
  onClose: () => void;
  /** Called only after the cashier taps Confirm. Add these to the cart. */
  onConfirm: (lines: ConfirmedLine<P>[]) => void;
  /** Inject a different recogniser (tests). Defaults to the Web Speech API. */
  recognizer?: SpeechRecognizerPort;
}

const STATUS_LABEL = {
  matched: 'Matched',
  ambiguous: 'Choose one',
  unmatched: 'No match',
} as const;

const STATUS_VARIANT = {
  matched: 'success',
  ambiguous: 'warning',
  unmatched: 'error',
} as const;

export function VoiceReviewModal<P extends VoiceProduct>({
  isOpen,
  products,
  existingQuantities,
  onClose,
  onConfirm,
  recognizer: recognizerProp,
}: VoiceReviewModalProps<P>) {
  const recognizer = useMemo(() => recognizerProp ?? new WebSpeechRecognizer(), [recognizerProp]);
  const [lines, setLines] = useState<ReviewLine<P>[]>([]);
  const [heard, setHeard] = useState('');
  const [interim, setInterim] = useState('');
  const [typed, setTyped] = useState('');
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const productsRef = useRef(products);
  productsRef.current = products;

  // Incremented whenever a listening session ends or the dialog closes, so late
  // recognition callbacks cannot add lines to a closed dialog.
  const sessionRef = useRef(0);
  const openRef = useRef(isOpen);
  openRef.current = isOpen;

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive !== false).sort((a, b) => a.name.localeCompare(b.name)),
    [products],
  );
  const issues = useMemo(
    () => validateLines(lines, products, existingQuantities),
    [lines, products, existingQuantities],
  );
  const canConfirm = lines.length > 0 && Object.keys(issues).length === 0;
  const totalUnits = lines.reduce(
    (sum, line) => sum + (Number.isInteger(line.quantity) && line.quantity > 0 ? line.quantity : 0),
    0,
  );

  const addFromText = useCallback((text: string) => {
    const items = parseUtterance(text);
    if (items.length === 0) {
      setError("I couldn't pick out any products. Try again, e.g. \"two bread and three sugar\".");
      return;
    }
    setError(null);
    setLines((prev) => [...prev, ...toReviewLines(items, productsRef.current)]);
  }, []);

  const startListening = () => {
    if (!recognizer.isSupported) {
      setError('Voice input is not supported in this browser. Use Chrome or Edge, or type below.');
      return;
    }

    const session = sessionRef.current + 1;
    sessionRef.current = session;
    setError(null);
    setInterim('');
    setListening(true);

    recognizer.start({
      onInterim: (text) => {
        if (sessionRef.current !== session || !openRef.current) return;
        setInterim(text);
      },
      onFinal: (text) => {
        if (sessionRef.current !== session || !openRef.current) return;
        setInterim('');
        setHeard((h) => `${h} ${text}`.trim());
        addFromText(text);
      },
      onError: (message) => {
        if (sessionRef.current !== session || !openRef.current) return;
        setError(message);
        setListening(false);
      },
      onEnd: () => {
        if (sessionRef.current !== session || !openRef.current) return;
        setListening(false);
        setInterim('');
      },
    });
  };

  const stopListening = () => {
    // Keep the session valid so a final phrase recognised by stop() is kept.
    // Starting again or closing the dialog invalidates it instead.
    recognizer.stop();
    setListening(false);
    setInterim('');
  };

  // Reset everything whenever the dialog closes; never leave the mic open.
  useEffect(() => {
    if (isOpen) return;
    sessionRef.current += 1;
    recognizer.stop();
    setLines([]);
    setHeard('');
    setInterim('');
    setTyped('');
    setListening(false);
    setError(null);
  }, [isOpen, recognizer]);

  useEffect(
    () => () => {
      sessionRef.current += 1;
      recognizer.stop();
    },
    [recognizer],
  );

  const updateLine = (id: string, patch: Partial<ReviewLine<P>>) =>
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  const removeLine = (id: string) => setLines((prev) => prev.filter((l) => l.id !== id));

  const confirm = () => {
    if (!canConfirm) return;
    sessionRef.current += 1;
    recognizer.stop();
    setListening(false);
    onConfirm(mergeConfirmed(lines, products));
    onClose();
  };

  const footer = (
    <>
      <Button variant="secondary" onClick={onClose}>
        Cancel
      </Button>
      <Button onClick={confirm} disabled={!canConfirm}>
        Add {totalUnits} unit{totalUnits === 1 ? '' : 's'} to cart
      </Button>
    </>
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Voice sale entry" size="lg" footer={footer}>
      <div className="space-y-4">
        <div className="rounded-lg border border-surface-100 bg-surface-50 p-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              type="button"
              variant={listening ? 'danger' : 'primary'}
              onClick={listening ? stopListening : startListening}
              disabled={!recognizer.isSupported}
              aria-pressed={listening}
              className="shrink-0"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 18.75a6.75 6.75 0 006.75-6.75M12 18.75V21m0-2.25a6.75 6.75 0 01-6.75-6.75M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3z"
                />
              </svg>
              {listening ? 'Stop listening' : 'Speak items'}
            </Button>
            <p className="text-sm text-surface-500" aria-live="polite">
              {!recognizer.isSupported
                ? 'Voice input is not supported in this browser. Use Chrome or Edge, or type below.'
                : listening
                  ? interim || 'Listening… say products and quantities.'
                  : 'Tap Speak items, then say products and quantities.'}
            </p>
          </div>
          <p className="mt-2 text-xs text-surface-400">
            Examples: “two bread and three sugar”, “a dozen eggs”, “milk”.
          </p>
        </div>

        {heard && (
          <p className="rounded-lg bg-surface-50 px-3 py-2 text-sm text-surface-600">
            <span className="font-medium">Heard:</span> {heard}
          </p>
        )}

        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            const text = typed.trim();
            if (!text) return;
            setHeard((h) => `${h} ${text}`.trim());
            addFromText(text);
            setTyped('');
          }}
        >
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Or type: two bread, three sugar"
            className="input flex-1"
            aria-label="Type items instead of speaking"
          />
          <Button type="submit" variant="secondary">
            Add typed items
          </Button>
        </form>

        {error && (
          <p role="alert" className="rounded bg-red-50 p-2 text-sm text-red-700">
            {error}
          </p>
        )}

        {lines.length === 0 ? (
          <p className="py-6 text-center text-sm text-surface-400">
            No items yet. Speak or type the products in this sale.
          </p>
        ) : (
          <ul className="space-y-2" aria-label="Recognised items">
            {lines.map((line) => {
              const issue = issues[line.id];
              const suggested = line.candidates.map((c) => c.product);
              const suggestedIds = new Set(suggested.map((p) => p.id));
              return (
                <li
                  key={line.id}
                  className={`rounded-lg border p-3 ${
                    issue ? 'border-amber-300 bg-amber-50' : 'border-surface-200 bg-white'
                  }`}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-surface-500">
                      Heard: <span className="font-medium text-surface-600">“{line.spokenName}”</span>
                    </p>
                    <Badge variant={STATUS_VARIANT[line.status]}>{STATUS_LABEL[line.status]}</Badge>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={Number.isNaN(line.quantity) ? '' : line.quantity}
                      onChange={(e) => updateLine(line.id, { quantity: e.target.valueAsNumber })}
                      className="input w-24 shrink-0"
                      aria-label={`Quantity for ${line.spokenName}`}
                    />
                    <select
                      value={line.productId ?? ''}
                      onChange={(e) => updateLine(line.id, { productId: e.target.value || null })}
                      className="input min-w-0 flex-1"
                      aria-label={`Product for ${line.spokenName}`}
                    >
                      <option value="">Choose product…</option>
                      {suggested.length > 0 && (
                        <optgroup label="Suggestions">
                          {suggested.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label="All products">
                        {activeProducts
                          .filter((p) => !suggestedIds.has(p.id))
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                      </optgroup>
                    </select>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeLine(line.id)}
                      aria-label={`Remove ${line.spokenName}`}
                      className="shrink-0 text-red-600 hover:bg-red-50"
                    >
                      Remove
                    </Button>
                  </div>
                  {issue && <p className="mt-2 text-sm text-amber-800">{issue}</p>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
}
