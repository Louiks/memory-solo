import { mulberry32, shuffle } from './rng';

describe('rng', () => {
  it('mulberry32 is deterministic and in [0,1)', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 50; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('different seeds differ', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });
  it('shuffle is a deterministic permutation and does not mutate input', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const copy = [...input];
    const s1 = shuffle(input, 7);
    expect(input).toEqual(copy);
    expect(s1).toEqual(shuffle(input, 7));
    expect([...s1].sort((x, y) => x - y)).toEqual(copy);
    expect(s1).not.toEqual(shuffle(input, 8));
  });
});
