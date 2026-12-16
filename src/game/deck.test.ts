import { createDeck, SYMBOLS } from './deck';
import { DIFFICULTIES } from './types';

describe('deck', () => {
  it('has enough unique symbols for the biggest difficulty', () => {
    expect(new Set(SYMBOLS).size).toBe(SYMBOLS.length);
    expect(SYMBOLS.length).toBeGreaterThanOrEqual(35);
  });
  it('uses only long-supported emoji (nothing from Symbols and Pictographs Extended-A)', () => {
    for (const s of SYMBOLS) for (const ch of s) expect(ch.codePointAt(0)!).not.toBeGreaterThanOrEqual(0x1fa70);
  });
  it('difficulties are 6/8/10/15/35 pairs', () => {
    expect(DIFFICULTIES.map((d) => [d.id, d.pairs])).toEqual([
      ['latwy', 6], ['sredni', 8], ['trudny', 10], ['mistrz', 15], ['ekspert', 35],
    ]);
  });
  it.each(DIFFICULTIES)('creates $pairs pairs for $id', ({ pairs }) => {
    const deck = createDeck(pairs, 1);
    expect(deck).toHaveLength(pairs * 2);
    expect(new Set(deck.map((c) => c.id)).size).toBe(pairs * 2);
    const byPair = new Map<number, string[]>();
    for (const c of deck) byPair.set(c.pairId, [...(byPair.get(c.pairId) ?? []), c.symbol]);
    expect(byPair.size).toBe(pairs);
    for (const syms of byPair.values()) {
      expect(syms).toHaveLength(2);
      expect(syms[0]).toBe(syms[1]);
    }
    expect(new Set(deck.map((c) => c.symbol)).size).toBe(pairs);
  });
  it('is deterministic per seed and shuffled', () => {
    expect(createDeck(8, 5)).toEqual(createDeck(8, 5));
    expect(createDeck(8, 5).map((c) => c.pairId)).not.toEqual(createDeck(8, 6).map((c) => c.pairId));
  });
  it('rejects invalid pair counts', () => {
    expect(() => createDeck(0, 1)).toThrow();
    expect(() => createDeck(SYMBOLS.length + 1, 1)).toThrow();
  });
});
