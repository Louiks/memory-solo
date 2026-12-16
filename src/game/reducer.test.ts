import { createDeck } from './deck';
import { elapsedMs, gameReducer, initGame, MISMATCH_DELAY_MS, type GameState } from './reducer';

const start = (pairs = 3): GameState => initGame(createDeck(pairs, 1));
const pairOf = (s: GameState, pairId: number) => s.cards.filter((c) => c.pairId === pairId).map((c) => c.id);

describe('gameReducer', () => {
  it('initial state', () => {
    const s = start(6);
    expect(s.cards).toHaveLength(12);
    expect(s.cards.every((c) => c.status === 'down')).toBe(true);
    expect(s).toMatchObject({ moves: 0, matchedPairs: 0, totalPairs: 6, phase: 'idle', startedAt: null, finishedAt: null });
    expect(MISMATCH_DELAY_MS).toBeGreaterThan(0);
  });

  it('first flip starts the game and records time, no move yet', () => {
    const s = gameReducer(start(), { type: 'flip', cardId: 0, now: 1000 });
    expect(s.cards[0]?.status).toBe('up');
    expect(s).toMatchObject({ phase: 'playing', startedAt: 1000, moves: 0 });
  });

  it('second flip counts a move; match keeps both matched', () => {
    let s = start();
    const [a, b] = pairOf(s, 0) as [number, number];
    s = gameReducer(s, { type: 'flip', cardId: a, now: 1 });
    s = gameReducer(s, { type: 'flip', cardId: b, now: 2 });
    expect(s.moves).toBe(1);
    expect(s.matchedPairs).toBe(1);
    expect(s.cards[a]?.status).toBe('matched');
    expect(s.cards[b]?.status).toBe('matched');
    expect(s.pendingMismatch).toBeNull();
  });

  it('mismatch locks the board until hideMismatch', () => {
    let s = start();
    const a = pairOf(s, 0)[0] as number;
    const b = pairOf(s, 1)[0] as number;
    const c = pairOf(s, 2)[0] as number;
    s = gameReducer(s, { type: 'flip', cardId: a, now: 1 });
    s = gameReducer(s, { type: 'flip', cardId: b, now: 2 });
    expect(s.moves).toBe(1);
    expect(s.pendingMismatch).toEqual([a, b]);
    expect(s.cards[a]?.status).toBe('up');
    const locked = gameReducer(s, { type: 'flip', cardId: c, now: 3 });
    expect(locked).toBe(s);
    s = gameReducer(s, { type: 'hideMismatch' });
    expect(s.cards[a]?.status).toBe('down');
    expect(s.cards[b]?.status).toBe('down');
    expect(s.pendingMismatch).toBeNull();
    expect(gameReducer(s, { type: 'flip', cardId: c, now: 4 }).cards[c]?.status).toBe('up');
  });

  it('ignores flips on already-up/matched cards and unknown ids; hideMismatch without pending is a no-op', () => {
    let s = start();
    s = gameReducer(s, { type: 'flip', cardId: 0, now: 1 });
    expect(gameReducer(s, { type: 'flip', cardId: 0, now: 2 })).toBe(s);
    expect(gameReducer(s, { type: 'flip', cardId: 99, now: 2 })).toBe(s);
    expect(gameReducer(s, { type: 'hideMismatch' })).toBe(s);
  });

  it('detects win and freezes the clock', () => {
    let s = start(3);
    let t = 100;
    for (let p = 0; p < 3; p++) {
      for (const id of pairOf(s, p)) s = gameReducer(s, { type: 'flip', cardId: id, now: (t += 10) });
    }
    expect(s.phase).toBe('won');
    expect(s.moves).toBe(3);
    expect(s.finishedAt).toBe(t);
    expect(elapsedMs(s, 99999)).toBe(t - 110);
    expect(gameReducer(s, { type: 'flip', cardId: 0, now: 5 })).toBe(s);
  });

  it('elapsedMs is 0 before start and live while playing', () => {
    let s = start();
    expect(elapsedMs(s, 500)).toBe(0);
    s = gameReducer(s, { type: 'flip', cardId: 0, now: 1000 });
    expect(elapsedMs(s, 4500)).toBe(3500);
    expect(elapsedMs(s, 500)).toBe(0);
  });

  it('restart yields a fresh state with the new deck', () => {
    const deck = createDeck(4, 9);
    const s = gameReducer(start(), { type: 'restart', deck });
    expect(s).toEqual(initGame(deck));
  });
});

describe('gameReducer versus mode', () => {
  const vs = (pairs = 3): GameState => initGame(createDeck(pairs, 1), true);

  it('solo state has no versus and stays on player 0', () => {
    const s = start();
    expect(s).toMatchObject({ versus: false, currentPlayer: 0, pairs: [0, 0] });
  });

  it('versus starts with the human (player 0)', () => {
    expect(vs()).toMatchObject({ versus: true, currentPlayer: 0, pairs: [0, 0] });
  });

  it('a found pair scores for the current player, marks the owner and keeps the turn', () => {
    let s = vs();
    for (const id of pairOf(s, 0)) s = gameReducer(s, { type: 'flip', cardId: id, now: 1 });
    expect(s.pairs).toEqual([1, 0]);
    expect(s.currentPlayer).toBe(0);
    expect(pairOf(s, 0).every((id) => s.cards[id]?.owner === 0)).toBe(true);
  });

  it('a mismatch passes the turn and the other player scores next', () => {
    let s = vs();
    s = gameReducer(s, { type: 'flip', cardId: pairOf(s, 0)[0] as number, now: 1 });
    s = gameReducer(s, { type: 'flip', cardId: pairOf(s, 1)[0] as number, now: 2 });
    expect(s.currentPlayer).toBe(1);
    s = gameReducer(s, { type: 'hideMismatch' });
    expect(s.currentPlayer).toBe(1);
    for (const id of pairOf(s, 2)) s = gameReducer(s, { type: 'flip', cardId: id, now: 3 });
    expect(s.pairs).toEqual([0, 1]);
    expect(s.currentPlayer).toBe(1);
    expect(pairOf(s, 2).every((id) => s.cards[id]?.owner === 1)).toBe(true);
  });

  it('solo mismatch never changes the player', () => {
    let s = start();
    s = gameReducer(s, { type: 'flip', cardId: pairOf(s, 0)[0] as number, now: 1 });
    s = gameReducer(s, { type: 'flip', cardId: pairOf(s, 1)[0] as number, now: 2 });
    expect(s.currentPlayer).toBe(0);
  });

  it('records every card that was ever face up, in order, without duplicates', () => {
    let s = vs();
    const [a, b] = [pairOf(s, 0)[0] as number, pairOf(s, 1)[0] as number];
    s = gameReducer(s, { type: 'flip', cardId: a, now: 1 });
    s = gameReducer(s, { type: 'flip', cardId: b, now: 2 });
    s = gameReducer(s, { type: 'hideMismatch' });
    s = gameReducer(s, { type: 'flip', cardId: a, now: 3 });
    expect(s.seen).toEqual([a, b]);
  });

  it('restart can switch the mode', () => {
    const deck = createDeck(3, 2);
    expect(gameReducer(start(), { type: 'restart', deck, versus: true }).versus).toBe(true);
    expect(gameReducer(vs(), { type: 'restart', deck }).versus).toBe(false);
  });

  it('ends when all pairs are taken', () => {
    let s = vs(2);
    for (let p = 0; p < 2; p++) for (const id of pairOf(s, p)) s = gameReducer(s, { type: 'flip', cardId: id, now: 1 });
    expect(s.phase).toBe('won');
    expect(s.pairs).toEqual([2, 0]);
  });
});
