import { chooseBotFlip } from './bot';
import { createDeck } from './deck';
import { gameReducer, initGame, rememberedCards, type GameState } from './reducer';

const vs = (pairs = 4, seed = 1): GameState => initGame(createDeck(pairs, seed), true);
const flip = (s: GameState, id: number) => gameReducer(s, { type: 'flip', cardId: id, now: 1 });
const ids = (s: GameState, pairId: number) => s.cards.filter((c) => c.pairId === pairId).map((c) => c.id);
const pairOf = (s: GameState, id: number) => s.cards.find((c) => c.id !== id && c.pairId === s.cards[id]?.pairId)!.id;
/** Reveal two cards of different pairs and hide them again; turn ends up with the computer. */
const reveal = (s: GameState, a: number, b: number) => gameReducer(flip(flip(s, a), b), { type: 'hideMismatch' });

describe('chooseBotFlip', () => {
  it('flips an unknown card on a fresh board', () => {
    const s = vs();
    const id = chooseBotFlip(s, 5);
    expect(s.cards[id]?.status).toBe('down');
  });

  it('takes a known pair (first flip), whichever way it became known', () => {
    const base = vs();
    const [a1, a2] = ids(base, 0) as [number, number];
    const b1 = ids(base, 1)[0] as number;
    const c1 = ids(base, 2)[0] as number;
    // a1, b1 seen (human mismatch); c1, a2 seen (computer mismatch): a1 + a2 now known
    const s = reveal(reveal(base, a1, b1), c1, a2);
    const first = chooseBotFlip(s, 7);
    expect([a1, a2]).toContain(first);
    expect(chooseBotFlip(flip(s, first), 7)).toBe(pairOf(s, first));
  });

  it('after an unknown first flip whose symbol is known elsewhere, flips that match', () => {
    let s = vs();
    const a1 = ids(s, 0)[0] as number;
    const b1 = ids(s, 1)[0] as number;
    s = reveal(s, a1, b1);
    const a2 = pairOf(s, a1);
    s = flip(s, a2); // somebody flips the unknown partner first
    expect(chooseBotFlip(s, 3)).toBe(a1);
  });

  it('after an unknown first flip with unknown symbol, flips another unknown card', () => {
    let s = vs();
    const a1 = ids(s, 0)[0] as number;
    s = flip(s, a1);
    const id = chooseBotFlip(s, 3);
    expect(id).not.toBe(a1);
    expect(s.seen).not.toContain(id);
    expect(s.cards[id]?.status).toBe('down');
  });

  it('never flips a known card while an unknown one is left and no match is known', () => {
    let s = vs(4);
    const a1 = ids(s, 0)[0] as number;
    const b1 = ids(s, 1)[0] as number;
    s = reveal(s, a1, b1);
    for (let seed = 0; seed < 50; seed++) {
      const id = chooseBotFlip(s, seed);
      expect(s.seen).not.toContain(id);
    }
  });

  it('flips a known card only when no unknown card is left', () => {
    // 2 pairs, everything seen but nothing matched, first flip: must take a known pair
    let s = vs(2);
    const [a1, a2] = ids(s, 0) as [number, number];
    const [b1, b2] = ids(s, 1) as [number, number];
    s = reveal(s, a1, b1);
    s = reveal(s, a2, b2);
    expect(s.seen).toHaveLength(4);
    const first = chooseBotFlip(s, 1);
    expect(s.cards[first]?.status).toBe('down');
    const after = flip(s, first);
    expect(chooseBotFlip(after, 1)).toBe(pairOf(s, first));
  });

  it('never picks matched or face-up cards', () => {
    let s = vs(3);
    for (const id of ids(s, 0)) s = flip(s, id);
    for (let seed = 0; seed < 30; seed++) expect(s.cards[chooseBotFlip(s, seed)]?.status).toBe('down');
  });

  it('is deterministic for a given seed and state', () => {
    const s = vs(10, 9);
    expect(chooseBotFlip(s, 42)).toBe(chooseBotFlip(s, 42));
  });

  it('plays a whole game without a single mistake: after the first sweep it never mismatches a known pair', () => {
    for (let seed = 1; seed <= 20; seed++) {
      let s = vs(8, seed);
      let guard = 0;
      while (s.phase !== 'won' && guard++ < 1000) {
        if (s.pendingMismatch) {
          s = gameReducer(s, { type: 'hideMismatch' });
          continue;
        }
        const knownPairBefore = s.cards.some(
          (c) => c.status === 'down' && s.seen.includes(c.id) && s.cards.some((o) => o.id !== c.id && o.pairId === c.pairId && s.seen.includes(o.id) && o.status === 'down'),
        );
        const hadUp = s.cards.some((c) => c.status === 'up');
        const first = hadUp ? null : chooseBotFlip(s, seed);
        if (first !== null) {
          s = flip(s, first);
          const second = chooseBotFlip(s, seed);
          const m = s.matchedPairs;
          s = flip(s, second);
          // a known pair is always taken
          if (knownPairBefore) expect(s.matchedPairs).toBe(m + 1);
        }
      }
      expect(s.phase).toBe('won');
      expect(s.matchedPairs).toBe(8);
    }
  });

  it('a lone bot needs fewer moves than one flip per card guess would, and never repeats a mismatch', () => {
    let s = vs(10, 3);
    const mismatches = new Set<string>();
    while (s.phase !== 'won') {
      if (s.pendingMismatch) {
        const key = [...s.pendingMismatch].sort().join('-');
        expect(mismatches.has(key)).toBe(false);
        mismatches.add(key);
        s = gameReducer(s, { type: 'hideMismatch' });
        continue;
      }
      s = flip(s, chooseBotFlip(s, 3));
    }
    // each mismatch reveals at least one new card: at most 2 mismatches per ... bounded by number of cards
    expect(mismatches.size).toBeLessThan(20);
  });
});

describe('rememberedCards vs chooseBotFlip', () => {
  it('matches the seen memory the bot plays from', () => {
    const base = vs();
    expect(rememberedCards(base)).toBe(0);
    const [a1, a2] = ids(base, 0) as [number, number];
    const b1 = ids(base, 1)[0] as number;
    const c1 = ids(base, 2)[0] as number;
    const s = reveal(reveal(base, a1, b1), c1, a2);
    expect(rememberedCards(s)).toBe(4);
    const first = chooseBotFlip(s, 3);
    expect([a1, a2]).toContain(first);
    expect(chooseBotFlip(flip(s, first), 3)).toBe(pairOf(s, first));
  });
});
