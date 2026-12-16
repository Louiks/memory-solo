import { loadMuted, saveMuted, SOUND_KEY } from './settings';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('sound settings', () => {
  it('defaults to sound on', () => expect(loadMuted(mem())).toBe(false));
  it('round-trips under memory.sound.v1', () => {
    const s = mem();
    saveMuted(true, s);
    expect(s.getItem(SOUND_KEY)).toBe('{"muted":true}');
    expect(SOUND_KEY).toBe('memory.sound.v1');
    expect(loadMuted(s)).toBe(true);
    saveMuted(false, s);
    expect(loadMuted(s)).toBe(false);
  });
  it('ignores corrupt data and throwing storage', () => {
    expect(loadMuted({ getItem: () => '{nope' })).toBe(false);
    expect(loadMuted({ getItem: () => { throw new Error('x'); } })).toBe(false);
    expect(() => saveMuted(true, { setItem: () => { throw new Error('x'); } })).not.toThrow();
  });
});
