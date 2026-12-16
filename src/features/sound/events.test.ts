import { createDeck } from '../../game/deck';
import { gameReducer, initGame, type GameState } from '../../game/reducer';
import { soundEvents } from './events';

const start = () => initGame(createDeck(2, 1));
const flip = (s: GameState, id: number) => gameReducer(s, { type: 'flip', cardId: id, now: 1000 });
const partner = (s: GameState, id: number) => s.cards.find((c) => c.id !== id && c.symbol === s.cards.find((x) => x.id === id)!.symbol)!.id;
const other = (s: GameState, id: number) => s.cards.find((c) => c.symbol !== s.cards.find((x) => x.id === id)!.symbol)!.id;

describe('soundEvents', () => {
  it('flip for the first card', () => {
    const s0 = start();
    expect(soundEvents(s0, flip(s0, s0.cards[0]!.id))).toEqual(['flip']);
  });
  it('flip + match on a pair', () => {
    const s0 = start();
    const a = s0.cards[0]!.id;
    const s1 = flip(s0, a);
    expect(soundEvents(s1, flip(s1, partner(s1, a)))).toEqual(['flip', 'match']);
  });
  it('flip + mismatch on a wrong pair', () => {
    const s0 = start();
    const a = s0.cards[0]!.id;
    const s1 = flip(s0, a);
    expect(soundEvents(s1, flip(s1, other(s1, a)))).toEqual(['flip', 'mismatch']);
  });
  it('distinct botMatch sound when the computer takes a pair, normal match for the human', () => {
    const s0 = initGame(createDeck(3, 1), true);
    const a = s0.cards[0]!.id;
    const s1 = flip(s0, a);
    expect(soundEvents(s1, flip(s1, partner(s1, a)))).toEqual(['flip', 'match']);
    const m0 = flip(flip(s0, a), other(s0, a)); // mismatch passes the turn to the computer
    const m1 = gameReducer(m0, { type: 'hideMismatch' });
    const b = m1.cards.find((c) => c.status === 'down')!.id;
    const m2 = flip(m1, b);
    expect(soundEvents(m2, flip(m2, partner(m2, b)))).toEqual(['flip', 'botMatch']);
  });
  it('win on the last pair', () => {
    let s = start();
    for (const sym of new Set(s.cards.map((c) => c.symbol))) {
      const ids = s.cards.filter((c) => c.symbol === sym).map((c) => c.id);
      s = flip(s, ids[0]!);
      if (sym === s.cards.at(-1)!.symbol) break;
      s = flip(s, ids[1]!);
    }
    const last = s.cards.find((c) => c.status === 'up')!;
    const next = flip(s, partner(s, last.id));
    expect(next.phase).toBe('won');
    expect(soundEvents(s, next)).toEqual(['flip', 'win']);
  });
  it('silent on hide-mismatch, restart and identical state', () => {
    const s0 = start();
    const a = s0.cards[0]!.id;
    const s2 = flip(flip(s0, a), other(s0, a));
    expect(soundEvents(s2, gameReducer(s2, { type: 'hideMismatch' }))).toEqual([]);
    expect(soundEvents(s2, start())).toEqual([]);
    expect(soundEvents(s0, s0)).toEqual([]);
  });
});
