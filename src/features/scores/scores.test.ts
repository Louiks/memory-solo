import { loadLastDifficulty, loadScores, parseScores, recordResult, saveLastDifficulty, saveScores, SCORES_KEY } from './scores';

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

describe('parseScores', () => {
  it('returns empty for null, garbage, wrong version or wrong shape', () => {
    expect(parseScores(null)).toEqual({});
    expect(parseScores('{nope')).toEqual({});
    expect(parseScores('[]')).toEqual({});
    expect(parseScores(JSON.stringify({ v: 2, best: {} }))).toEqual({});
    expect(parseScores(JSON.stringify({ v: 1, best: 5 }))).toEqual({});
  });
  it('keeps valid entries and drops invalid values and unknown levels', () => {
    const raw = JSON.stringify({
      v: 1,
      best: {
        latwy: { moves: 9, timeMs: 30000 },
        sredni: { moves: -1, timeMs: 'x' },
        trudny: { moves: 12.5, timeMs: 0 },
        bogus: { moves: 1, timeMs: 1 },
      },
    });
    expect(parseScores(raw)).toEqual({ latwy: { moves: 9, timeMs: 30000 } });
  });
  it('keeps a half-valid entry', () => {
    const raw = JSON.stringify({ v: 1, best: { latwy: { moves: 7, timeMs: null } } });
    expect(parseScores(raw)).toEqual({ latwy: { moves: 7 } });
  });
});

describe('recordResult', () => {
  it('first result is a record in both', () => {
    const r = recordResult({}, 'latwy', { moves: 10, timeMs: 40000 });
    expect(r.scores.latwy).toEqual({ moves: 10, timeMs: 40000 });
    expect(r.record).toEqual({ moves: true, time: true });
    expect(r.isRecord).toBe(true);
  });
  it('tracks moves and time independently, ties are not records', () => {
    const base = { latwy: { moves: 10, timeMs: 40000 } };
    const r = recordResult(base, 'latwy', { moves: 8, timeMs: 50000 });
    expect(r.scores.latwy).toEqual({ moves: 8, timeMs: 40000 });
    expect(r.record).toEqual({ moves: true, time: false });
    const t = recordResult(base, 'latwy', { moves: 10, timeMs: 40000 });
    expect(t.isRecord).toBe(false);
    expect(t.scores).toEqual(base);
  });
  it('does not mutate input and leaves other levels', () => {
    const base = { sredni: { moves: 20, timeMs: 1000 } };
    const r = recordResult(base, 'latwy', { moves: 1, timeMs: 1 });
    expect(base).toEqual({ sredni: { moves: 20, timeMs: 1000 } });
    expect(r.scores.sredni).toEqual({ moves: 20, timeMs: 1000 });
  });
});

describe('storage', () => {
  it('round-trips scores', () => {
    const s = memStorage();
    saveScores(s, { mistrz: { moves: 30, timeMs: 90000 } });
    expect(loadScores(s)).toEqual({ mistrz: { moves: 30, timeMs: 90000 } });
    expect(s.getItem(SCORES_KEY)).toContain('"v":1');
  });
  it('survives corrupt data and throwing storage', () => {
    expect(loadScores(memStorage({ [SCORES_KEY]: '###' }))).toEqual({});
    const bad = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } } as unknown as Storage;
    expect(loadScores(bad)).toEqual({});
    expect(() => saveScores(bad, {})).not.toThrow();
    expect(loadLastDifficulty(bad)).toBe('latwy');
    expect(() => saveLastDifficulty(bad, 'sredni')).not.toThrow();
  });
  it('remembers last difficulty and rejects unknown', () => {
    const s = memStorage();
    expect(loadLastDifficulty(s)).toBe('latwy');
    saveLastDifficulty(s, 'trudny');
    expect(loadLastDifficulty(s)).toBe('trudny');
    s.setItem('memory.difficulty.v1', 'zzz');
    expect(loadLastDifficulty(s)).toBe('latwy');
  });
});

describe('photo level keys', () => {
  it('keeps records per pair count', () => {
    const a = recordResult({}, 'zdjecia-12', { moves: 20, timeMs: 30000 });
    const b = recordResult(a.scores, 'zdjecia-8', { moves: 15, timeMs: 20000 });
    expect(b.scores['zdjecia-12']).toEqual({ moves: 20, timeMs: 30000 });
    expect(b.scores['zdjecia-8']).toEqual({ moves: 15, timeMs: 20000 });
  });
  it('parses stored photo keys and ignores malformed ones', () => {
    const raw = JSON.stringify({ v: 1, best: { 'zdjecia-12': { moves: 9 }, 'zdjecia-x': { moves: 1 }, latwy: { moves: 5 } } });
    expect(parseScores(raw)).toEqual({ 'zdjecia-12': { moves: 9 }, latwy: { moves: 5 } });
  });
});
