/**
 * Pure fuzzy matcher: maps a spoken product name to catalogue products.
 * No dependencies. Handles plurals, small misspellings, SKU matches and extra words.
 */

export interface VoiceProduct {
  id: string;
  name: string;
  sku?: string | null;
  barcode?: string | null;
  /** Quantity currently on hand, if known (used for review warnings). */
  stock?: number | null;
  /** Defaults to true when omitted. */
  isActive?: boolean;
}

export interface MatchCandidate<P extends VoiceProduct = VoiceProduct> {
  product: P;
  /** 0..1, higher is better. */
  score: number;
}

export type MatchStatus = 'matched' | 'ambiguous' | 'unmatched';

export interface MatchResult<P extends VoiceProduct = VoiceProduct> {
  spokenName: string;
  status: MatchStatus;
  /** Present only when status is "matched". */
  best: P | null;
  candidates: MatchCandidate<P>[];
}

const CANDIDATE_THRESHOLD = 0.5;
const CONFIDENT_SCORE = 0.85;
const CONFIDENT_GAP = 0.08;
const SOLE_CANDIDATE_SCORE = 0.7;
const MAX_CANDIDATES = 5;

function singular(word: string): string {
  return word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;
}

export function normaliseTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(singular);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const curr = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min((prev[j] ?? 0) + 1, (curr[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost);
    }
    prev = curr;
  }
  return prev[b.length] ?? Math.max(a.length, b.length);
}

function tokenSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a))) return 0.9;
  const sim = 1 - levenshtein(a, b) / Math.max(a.length, b.length);
  return sim >= 0.7 ? sim : 0;
}

function scoreName(spoken: string[], target: string[]): number {
  if (spoken.length === 0 || target.length === 0) return 0;
  let spokenTotal = 0;
  const usedTargets = new Set<number>();
  for (const s of spoken) {
    let best = 0;
    let bestIndex = -1;
    target.forEach((t, index) => {
      const sim = tokenSimilarity(s, t);
      if (sim > best) {
        best = sim;
        bestIndex = index;
      }
    });
    spokenTotal += best;
    if (bestIndex >= 0) usedTargets.add(bestIndex);
  }
  const spokenCoverage = spokenTotal / spoken.length;
  const targetCoverage = usedTargets.size / target.length;
  return 0.8 * spokenCoverage + 0.2 * targetCoverage;
}

function scoreProduct(spoken: string[], product: VoiceProduct): number {
  const joined = spoken.join('');
  const sku = product.sku ? normaliseTokens(product.sku).join('') : '';
  if (sku && sku === joined) return 1;
  return scoreName(spoken, normaliseTokens(product.name));
}

export function matchProducts<P extends VoiceProduct>(spokenName: string, products: P[]): MatchResult<P> {
  const spoken = normaliseTokens(spokenName);
  const candidates = products
    .filter((p) => p.isActive !== false)
    .map((product) => ({ product, score: scoreProduct(spoken, product) }))
    .filter((c) => c.score >= CANDIDATE_THRESHOLD)
    .sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name))
    .slice(0, MAX_CANDIDATES);

  const top = candidates[0];
  if (!top) return { spokenName, status: 'unmatched', best: null, candidates: [] };

  const second = candidates[1];
  // A lone, reasonably close candidate is accepted ("shugar" -> "Sugar 1kg"); with rivals it must clearly win.
  const strong = top.score >= CONFIDENT_SCORE || (!second && top.score >= SOLE_CANDIDATE_SCORE);
  const confident = strong && (!second || top.score - second.score >= CONFIDENT_GAP);
  return confident
    ? { spokenName, status: 'matched', best: top.product, candidates }
    : { spokenName, status: 'ambiguous', best: null, candidates };
}
