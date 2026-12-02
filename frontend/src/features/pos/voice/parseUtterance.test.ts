import { describe, expect, it } from 'vitest';
import { parseUtterance } from './parseUtterance';

describe('parseUtterance', () => {
  const cases: Array<[string, Array<[number, string]>]> = [
    ['two bread and three sugar', [[2, 'bread'], [3, 'sugar']]],
    ['two bread three sugar one soap', [[2, 'bread'], [3, 'sugar'], [1, 'soap']]],
    ['2 bread, 3 sugar', [[2, 'bread'], [3, 'sugar']]],
    ['a dozen eggs', [[12, 'eggs']]],
    ['half dozen eggs', [[6, 'eggs']]],
    ['bread two', [[2, 'bread']]],
    ['eggs a dozen', [[12, 'eggs']]],
    ['twenty one sugar', [[21, 'sugar']]],
    ['milk', [[1, 'milk']]],
    ['a bread', [[1, 'bread']]],
    ['three packets of sugar', [[3, 'sugar']]],
    ['2x bread', [[2, 'bread']]],
    ['two fanta 500 ml', [[2, 'fanta 500 ml']]],
    ['one soap then two salt plus three rice', [[1, 'soap'], [2, 'salt'], [3, 'rice']]],
    ['Two Bread, And Three Sugar.', [[2, 'bread'], [3, 'sugar']]],
  ];

  it.each(cases)('parses "%s"', (text, expected) => {
    expect(parseUtterance(text).map((i) => [i.quantity, i.spokenName])).toEqual(expected);
  });

  it('returns nothing for empty or noise-only input', () => {
    expect(parseUtterance('')).toEqual([]);
    expect(parseUtterance('   ,, ')).toEqual([]);
  });

  it('ignores a zero quantity', () => {
    expect(parseUtterance('zero bread')).toEqual([]);
  });
});
