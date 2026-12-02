/**
 * Pure review-step logic: build review lines from parsed speech, validate them,
 * and merge them into cart lines. Nothing here touches the cart or the API.
 */
import { matchProducts, type MatchCandidate, type MatchStatus, type VoiceProduct } from './matchProducts';
import type { ParsedItem } from './parseUtterance';

export interface ReviewLine<P extends VoiceProduct = VoiceProduct> {
  id: string;
  spokenName: string;
  quantity: number;
  /** Selected product. Null until matched with confidence or chosen by the cashier. */
  productId: string | null;
  status: MatchStatus;
  candidates: MatchCandidate<P>[];
}

export interface ConfirmedLine<P extends VoiceProduct = VoiceProduct> {
  product: P;
  quantity: number;
}

let sequence = 0;

export function toReviewLines<P extends VoiceProduct>(items: ParsedItem[], products: P[]): ReviewLine<P>[] {
  return items.map((item) => {
    const match = matchProducts(item.spokenName, products);
    sequence += 1;
    return {
      id: `voice-line-${sequence}`,
      spokenName: item.spokenName,
      quantity: item.quantity,
      // Ambiguous matches are NOT pre-selected: the cashier must choose.
      productId: match.status === 'matched' && match.best ? match.best.id : null,
      status: match.status,
      candidates: match.candidates,
    };
  });
}

/**
 * Returns a map of line id -> problem. An empty map means the review can be confirmed.
 *
 * `alreadyInCart` holds the quantity of each product already in the current sale, so a
 * voice line cannot push the cart above the available stock.
 */
export function validateLines<P extends VoiceProduct>(
  lines: ReviewLine<P>[],
  products: P[],
  alreadyInCart: Record<string, number> = {},
): Record<string, string> {
  const byId = new Map(products.map((p) => [p.id, p]));
  const totals = new Map<string, number>();

  for (const [productId, quantity] of Object.entries(alreadyInCart)) {
    if (Number.isInteger(quantity) && quantity > 0) {
      totals.set(productId, quantity);
    }
  }

  for (const line of lines) {
    if (line.productId && Number.isInteger(line.quantity) && line.quantity > 0) {
      totals.set(line.productId, (totals.get(line.productId) ?? 0) + line.quantity);
    }
  }

  const issues: Record<string, string> = {};
  for (const line of lines) {
    if (!line.productId) {
      issues[line.id] = line.status === 'unmatched' ? 'No match found. Choose a product or remove the line.' : 'Choose the right product.';
    } else if (!Number.isInteger(line.quantity) || line.quantity < 1) {
      issues[line.id] = 'Quantity must be a whole number of 1 or more.';
    } else {
      const stock = byId.get(line.productId)?.stock;
      if (stock !== null && stock !== undefined && (totals.get(line.productId) ?? 0) > stock) {
        issues[line.id] = `Only ${stock} in stock.`;
      }
    }
  }
  return issues;
}

/** Merges lines that resolve to the same product, keeping first-seen order. */
export function mergeConfirmed<P extends VoiceProduct>(lines: ReviewLine<P>[], products: P[]): ConfirmedLine<P>[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const merged = new Map<string, ConfirmedLine<P>>();
  for (const line of lines) {
    const product = line.productId ? byId.get(line.productId) : undefined;
    if (!product) continue;
    const existing = merged.get(product.id);
    if (existing) existing.quantity += line.quantity;
    else merged.set(product.id, { product, quantity: line.quantity });
  }
  return [...merged.values()];
}
