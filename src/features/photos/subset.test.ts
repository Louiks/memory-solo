import { clampPairs, pairOptions, pickSubset, MIN_PAIRS } from './subset';

describe('pairOptions', () => {
  it('offers presets capped by the number of photos, plus "all"', () => {
    expect(pairOptions(36)).toEqual([8, 12, 18, 36]);
    expect(pairOptions(14)).toEqual([8, 12, 14]);
    expect(pairOptions(12)).toEqual([8, 12]);
    expect(pairOptions(5)).toEqual([5]);
  });
  it('offers nothing below the minimum', () => {
    expect(pairOptions(MIN_PAIRS - 1)).toEqual([]);
    expect(pairOptions(0)).toEqual([]);
  });
});

describe('clampPairs', () => {
  it('keeps a valid choice and otherwise falls back to the largest allowed', () => {
    expect(clampPairs(12, 36)).toBe(12);
    expect(clampPairs(18, 10)).toBe(10);
    expect(clampPairs(7, 36)).toBe(8);
  });
});

describe('pickSubset', () => {
  const ids = Array.from({ length: 20 }, (_, i) => i + 1);
  it('draws unique ids, deterministic per seed, different across seeds', () => {
    const a = pickSubset(ids, 8, 1);
    expect(a).toHaveLength(8);
    expect(new Set(a).size).toBe(8);
    expect(a.every((x) => ids.includes(x))).toBe(true);
    expect(pickSubset(ids, 8, 1)).toEqual(a);
    expect(pickSubset(ids, 8, 2)).not.toEqual(a);
  });
  it('caps at the available ids', () => {
    expect(pickSubset([1, 2, 3], 10, 1)).toHaveLength(3);
  });
});
