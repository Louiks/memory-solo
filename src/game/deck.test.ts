import { createDeck, createPhotoDeck, SYMBOLS } from './deck';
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

describe('createPhotoDeck', () => {
  const photos = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, url: `blob:p${i + 1}` }));
  it('deals a shuffled deck of image pairs from a random subset', () => {
    const deck = createPhotoDeck(photos, 8, 7);
    expect(deck).toHaveLength(16);
    expect(deck.map((c) => c.id)).toEqual(Array.from({ length: 16 }, (_, i) => i));
    const byPair = new Map<number, string[]>();
    for (const c of deck) byPair.set(c.pairId, [...(byPair.get(c.pairId) ?? []), c.image!]);
    expect(byPair.size).toBe(8);
    for (const imgs of byPair.values()) expect(imgs[0]).toBe(imgs[1]);
    expect(new Set([...byPair.values()].map((i) => i[0])).size).toBe(8);
  });
  it('draws a different subset for a different seed', () => {
    const urls = (seed: number) => new Set(createPhotoDeck(photos, 8, seed).map((c) => c.image));
    expect(urls(1)).not.toEqual(urls(2));
  });
  it('rejects fewer than 4 pairs or more pairs than photos', () => {
    expect(() => createPhotoDeck(photos, 3, 1)).toThrow();
    expect(() => createPhotoDeck(photos.slice(0, 5), 6, 1)).toThrow();
  });
});
