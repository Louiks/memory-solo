import { loadMode, loadTally, MODE_KEY, outcomeOf, parseTally, recordOutcome, saveMode, saveTally, TALLY_KEY } from './versus';

function memStorage(initial: Record<string, string> = {}): Storage {
  const m = new Map(Object.entries(initial));
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    get length() { return m.size; },
  };
}

describe('mode', () => {
  it('defaults to solo, round-trips, ignores junk', () => {
    expect(loadMode(memStorage())).toBe('solo');
    const st = memStorage();
    saveMode(st, 'versus');
    expect(loadMode(st)).toBe('versus');
    expect(MODE_KEY).toMatch(/v1$/);
    expect(loadMode(memStorage({ [MODE_KEY]: 'x' }))).toBe('solo');
  });
  it('survives a throwing storage', () => {
    const bad = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } } as unknown as Storage;
    expect(loadMode(bad)).toBe('solo');
    expect(() => saveMode(bad, 'versus')).not.toThrow();
    expect(loadTally(bad)).toEqual({});
  });
});

describe('outcomeOf', () => {
  it('compares pairs', () => {
    expect(outcomeOf([5, 3])).toBe('win');
    expect(outcomeOf([3, 5])).toBe('loss');
    expect(outcomeOf([4, 4])).toBe('draw');
  });
});

describe('tally', () => {
  it('records outcomes per level', () => {
    let t = recordOutcome({}, 'latwy', 'win');
    t = recordOutcome(t, 'latwy', 'win');
    t = recordOutcome(t, 'latwy', 'loss');
    t = recordOutcome(t, 'mistrz', 'draw');
    expect(t).toEqual({ latwy: { win: 2, loss: 1, draw: 0 }, mistrz: { win: 0, loss: 0, draw: 1 } });
  });
  it('does not mutate and persists', () => {
    const a = {};
    recordOutcome(a, 'latwy', 'win');
    expect(a).toEqual({});
    const st = memStorage();
    saveTally(st, recordOutcome({}, 'sredni', 'loss'));
    expect(JSON.parse(st.getItem(TALLY_KEY) as string).v).toBe(1);
    expect(loadTally(st)).toEqual({ sredni: { win: 0, loss: 1, draw: 0 } });
  });
  it('parse rejects garbage', () => {
    expect(parseTally(null)).toEqual({});
    expect(parseTally('{')).toEqual({});
    expect(parseTally('{"v":2,"tally":{}}')).toEqual({});
    expect(parseTally('{"v":1,"tally":{"zzz":{"win":1},"latwy":{"win":-1,"loss":2.5,"draw":"x"},"trudny":{"win":3}}}')).toEqual({ trudny: { win: 3, loss: 0, draw: 0 } });
  });
});
