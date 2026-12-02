/**
 * Pure function: turns a spoken sentence into { quantity, spokenName } items.
 *
 *   "two bread and three sugar"   -> [2 bread, 3 sugar]
 *   "a dozen eggs"                -> [12 eggs]
 *   "bread two"                   -> [2 bread]
 *   "two bread three sugar one soap" -> [2 bread, 3 sugar, 1 soap]
 *
 * Rules:
 *  - Items are split on "and", "then", "plus", "also", commas and semicolons.
 *  - Inside a segment that STARTS with a quantity, every further quantity starts a new item
 *    (speech recognisers rarely insert commas).
 *  - A segment with no leading quantity may carry it at the end ("bread two").
 *  - A number followed by a size unit ("500 ml", "2 kg") is part of the product name.
 *  - No quantity at all means 1.
 */

export interface ParsedItem {
  quantity: number;
  spokenName: string;
}

const UNITS = new Map<string, number>([
  ['zero', 0], ['one', 1], ['two', 2], ['three', 3], ['four', 4], ['five', 5],
  ['six', 6], ['seven', 7], ['eight', 8], ['nine', 9], ['ten', 10], ['eleven', 11],
  ['twelve', 12], ['thirteen', 13], ['fourteen', 14], ['fifteen', 15], ['sixteen', 16],
  ['seventeen', 17], ['eighteen', 18], ['nineteen', 19],
]);

const TENS = new Map<string, number>([
  ['twenty', 20], ['thirty', 30], ['forty', 40], ['fifty', 50],
  ['sixty', 60], ['seventy', 70], ['eighty', 80], ['ninety', 90],
]);

const SIZE_UNITS = new Set([
  'ml', 'l', 'cl', 'cc', 'litre', 'litres', 'liter', 'liters',
  'g', 'mg', 'kg', 'gram', 'grams', 'kilo', 'kilos', 'oz', 'lb',
]);

const LEADING_FILLER = new Set(['of', 'x', 'pieces', 'piece', 'pcs', 'packets', 'packet', 'please']);

interface Quantity {
  value: number;
  consumed: number;
}

function readNumber(tokens: string[], i: number): Quantity | null {
  const t = tokens[i];
  if (t === undefined) return null;
  const next = tokens[i + 1];

  if (t === 'half' && next === 'dozen') return { value: 6, consumed: 2 };
  if ((t === 'a' || t === 'an') && next === 'dozen') return { value: 12, consumed: 2 };
  if (t === 'dozen') return { value: 12, consumed: 1 };

  if (/^\d+$/.test(t)) return { value: Number(t), consumed: 1 };
  const times = /^(\d+)x$/.exec(t);
  if (times?.[1]) return { value: Number(times[1]), consumed: 1 };

  const tens = TENS.get(t);
  if (tens !== undefined) {
    const unit = next === undefined ? undefined : UNITS.get(next);
    if (unit !== undefined && unit >= 1 && unit <= 9) return { value: tens + unit, consumed: 2 };
    return { value: tens, consumed: 1 };
  }

  const unit = UNITS.get(t);
  if (unit !== undefined) return { value: unit, consumed: 1 };
  return null;
}

/** A quantity, unless it is really part of a size ("500 ml"). */
function readQuantity(tokens: string[], i: number, allowArticle: boolean): Quantity | null {
  const q = readNumber(tokens, i);
  if (q) {
    const after = tokens[i + q.consumed];
    if (after !== undefined && SIZE_UNITS.has(after)) return null;
    return q;
  }
  const t = tokens[i];
  if (allowArticle && (t === 'a' || t === 'an') && tokens.length > i + 1) {
    return { value: 1, consumed: 1 };
  }
  return null;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[-_/]/g, ' ')
    .replace(/[^\p{L}\p{N}\s,;]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function splitSegments(text: string): string[][] {
  const normalised = text
    .toLowerCase()
    .replace(/\b(and|then|plus|also)\b/g, ',')
    .replace(/;/g, ',');
  return normalised
    .split(',')
    .map((part) => tokenize(part))
    .filter((tokens) => tokens.length > 0);
}

function cleanName(tokens: string[]): string {
  let start = 0;
  while (start < tokens.length && LEADING_FILLER.has(tokens[start] ?? '')) start += 1;
  return tokens.slice(start).join(' ').trim();
}

function parseSegment(tokens: string[]): ParsedItem[] {
  const items: ParsedItem[] = [];
  const push = (quantity: number, nameTokens: string[]) => {
    const spokenName = cleanName(nameTokens);
    if (spokenName && quantity > 0) items.push({ quantity, spokenName });
  };

  const lead = readQuantity(tokens, 0, true);
  if (lead) {
    let current = { quantity: lead.value, name: [] as string[] };
    let i = lead.consumed;
    while (i < tokens.length) {
      const q = readQuantity(tokens, i, false);
      if (q && current.name.length > 0) {
        push(current.quantity, current.name);
        current = { quantity: q.value, name: [] };
        i += q.consumed;
      } else {
        current.name.push(tokens[i] ?? '');
        i += 1;
      }
    }
    push(current.quantity, current.name);
    return items;
  }

  // Trailing quantity: "bread two", "eggs a dozen".
  const len = tokens.length;
  for (const start of [len - 2, len - 1]) {
    if (start < 1) continue;
    const q = readQuantity(tokens, start, false);
    if (q && start + q.consumed === len) {
      push(q.value, tokens.slice(0, start));
      return items;
    }
  }

  push(1, tokens);
  return items;
}

export function parseUtterance(text: string): ParsedItem[] {
  return splitSegments(text).flatMap(parseSegment);
}
