import { pickSubset } from './subset';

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
