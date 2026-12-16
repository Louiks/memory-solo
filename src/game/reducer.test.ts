import { chooseBotFlip } from './bot';
import { createDeck } from './deck';
import { mulberry32 } from './rng';
import { botCertainSweep, elapsedMs, gameReducer, initGame, rememberedCards, MISMATCH_DELAY_MS, type GameState } from './reducer';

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

describe('missed pairs', () => {
  const run = (s: GameState, ids: number[]): GameState => {
    let t = 1;
    for (const id of ids) {
      s = gameReducer(s, { type: 'flip', cardId: id, now: t++ });
      if (s.pendingMismatch) s = gameReducer(s, { type: 'hideMismatch' });
    }
    return s;
  };
  const p = (s: GameState, n: number) => pairOf(s, n) as [number, number];

  it('seen match flipped wrong counts +1', () => {
    const s0 = start(3);
    const [a1, a2] = p(s0, 0);
    const [b1] = p(s0, 1);
    const [c1] = p(s0, 2);
    // a1,b1 seen; c1,a2 seen (a2 itself was new: bad luck, 0); now a1 first, c1 second: partner a2 seen -> missed
    expect(run(s0, [a1, b1, c1, a2]).missed).toBe(0);
    expect(run(s0, [a1, b1, c1, a2, a1, c1]).missed).toBe(1);
  });

  it('unseen match counts 0', () => {
    const s0 = start(3);
    expect(run(s0, [p(s0, 0)[0], p(s0, 1)[0]]).missed).toBe(0);
  });

  it('the right match counts 0', () => {
    const s0 = start(3);
    const [a1, a2] = p(s0, 0);
    expect(run(s0, [a1, p(s0, 1)[0], a1, a2]).missed).toBe(0);
  });

  it('first card seen before and its partner too counts', () => {
    const s0 = start(3);
    const [a1, a2] = p(s0, 0);
    const [b1] = p(s0, 1);
    const [c1] = p(s0, 2);
    const seenBoth = run(s0, [a1, b1, a2, c1]); // a1 seen, a2 seen; a2 first had a seen partner (a1) -> 1
    expect(seenBoth.seen).toEqual(expect.arrayContaining([a1, a2]));
    const s = run(seenBoth, [a1, c1]);
    expect(s.missed).toBe(seenBoth.missed + 1);
  });

  it('bot turns never count', () => {
    const s0 = initGame(createDeck(3, 1), true);
    const [a1, a2] = p(s0, 0);
    const [b1] = p(s0, 1);
    const [c1] = p(s0, 2);
    let s = run(s0, [a1, b1]); // human mismatch -> bot
    expect(s.currentPlayer).toBe(1);
    s = run(s, [c1, a2]); // bot mismatch
    s = run(s, [c1, b1]); // human: c1 partner unseen -> 0
    expect(s.missed).toBe(0);
    expect(s.currentPlayer).toBe(1);
    s = run(s, [a1, c1]); // bot flips seen-partner card wrong: not counted
    expect(s.currentPlayer).toBe(0);
    expect(s.missed).toBe(0);
  });

  it('versus: human counts on own turn', () => {
    const s0 = initGame(createDeck(3, 1), true);
    const [a1, a2] = p(s0, 0);
    const [b1] = p(s0, 1);
    const [c1] = p(s0, 2);
    let s = run(s0, [a1, b1]); // human
    s = run(s, [c1, a2]); // bot
    expect(s.currentPlayer).toBe(0);
    s = run(s, [a1, c1]); // human: a2 seen -> missed
    expect(s.missed).toBe(1);
  });
  describe('second card whose partner was already seen', () => {
    const setup = () => {
      const s0 = start(4);
      return { s0, A: p(s0, 0), B: p(s0, 1), C: p(s0, 2), D: p(s0, 3) };
    };

    it('owner case: pair B fully seen, flip X then B1 counts +1', () => {
      const { s0, A, B, C } = setup();
      const s1 = run(s0, [B[0], A[0], B[1], C[0]]); // B1, B2 both seen and unmatched
      expect(s1.seen).toEqual(expect.arrayContaining([B[0], B[1]]));
      expect(run(s1, [A[0], B[0]]).missed).toBe(s1.missed + 1);
      expect(run(s1, [A[0], B[1]]).missed).toBe(s1.missed + 1);
    });

    it('bad luck: new first card, new second card whose partner is known counts 0', () => {
      const { s0, A, B, C } = setup();
      const s1 = run(s0, [B[0], A[0]]); // B1 known, A1 known; C unseen
      expect(s1.seen).not.toContain(B[1]);
      expect(run(s1, [C[0], B[1]]).missed).toBe(s1.missed);
    });

    it('only the second card partner seen (second itself unseen) counts 0', () => {
      const { s0, A, B, C } = setup();
      const s1 = run(s0, [B[0], A[0]]); // B1 seen, B2 not
      expect(s1.missed).toBe(0);
      expect(s1.seen).not.toContain(B[1]);
      expect(run(s1, [C[0], B[1]]).missed).toBe(0);
    });

    it('first card partner seen still counts', () => {
      const { s0, A, B, C } = setup();
      const s1 = run(s0, [A[0], B[0]]);
      expect(run(s1, [A[1], C[0]]).missed).toBe(1);
    });

    it('both first and second partners seen counts once', () => {
      const { s0, A, B } = setup();
      const s1 = run(s0, [A[0], B[0]]);
      expect(run(s1, [A[1], B[1]]).missed).toBe(1);
    });

    it('partner seen only during this turn counts 0', () => {
      const { s0, C, D } = setup();
      expect(run(s0, [C[0], D[0]]).missed).toBe(0);
    });

    it('a correct match counts 0 even with seen cards', () => {
      const { s0, A, B } = setup();
      const s1 = run(s0, [A[0], B[0]]);
      expect(run(s1, [B[0], B[1]]).missed).toBe(0);
    });

    it('bot turns never count for the second-card case', () => {
      const s0 = initGame(createDeck(4, 1), true);
      const A = p(s0, 0), B = p(s0, 1), C = p(s0, 2);
      let s = run(s0, [A[0], B[0]]); // human mismatch -> bot
      expect(s.currentPlayer).toBe(1);
      s = run(s, [C[0], B[1]]); // bot: second card's partner seen
      expect(s.missed).toBe(0);
    });
  });
});

describe('rememberedCards', () => {
  const s0 = initGame(createDeck(4, 1), true);
  const f = (s: GameState, id: number) => gameReducer(s, { type: 'flip', cardId: id, now: 1 });
  const ids = (pairId: number) => s0.cards.filter((c) => c.pairId === pairId).map((c) => c.id) as [number, number];
  const hide = (s: GameState) => gameReducer(s, { type: 'hideMismatch' });

  it('is 0 at the start', () => {
    expect(rememberedCards(s0)).toBe(0);
    expect(s0.rememberedMax).toBe(0);
  });

  it('counts each newly seen card once, drops by 2 on a match, keeps the max', () => {
    const [a1, a2] = ids(0);
    const [b1] = ids(1);
    let s = f(s0, a1);
    expect(rememberedCards(s)).toBe(1);
    s = hide(f(s, b1));
    expect(rememberedCards(s)).toBe(2);
    s = f(s, a1); // already seen: no double count
    expect(rememberedCards(s)).toBe(2);
    s = f(s, a2);
    expect(rememberedCards(s)).toBe(1); // matched pair leaves memory (only b1 left)
    expect(s.rememberedMax).toBe(2);
    expect(s.matchedPairs).toBe(1);
  });
});

describe('rememberedCards after the computer\'s lucky first-sight pair', () => {
  const s0 = initGame(createDeck(4, 1), true);
  const f = (s: GameState, id: number) => gameReducer(s, { type: 'flip', cardId: id, now: 1 });
  const ids = (pairId: number) => s0.cards.filter((c) => c.pairId === pairId).map((c) => c.id) as [number, number];

  function botTurn() {
    const [a1] = ids(0);
    const [b1] = ids(1);
    let s = f(f(s0, a1), b1); // human mismatch -> 2 remembered, bot's turn
    s = gameReducer(s, { type: 'hideMismatch' });
    expect(s.currentPlayer).toBe(1);
    return s;
  }

  it('keeps rememberedCards and rememberedMax unchanged: the matched cards never count', () => {
    const before = botTurn();
    const [c1, c2] = ids(2);
    const mid = f(before, c1);
    let s = f(mid, c2);
    expect(s.pairs[1]).toBe(1);
    expect(rememberedCards(s)).toBe(rememberedCards(before));
    expect(rememberedCards(s)).toBe(2);
    expect(s.rememberedMax).toBe(before.rememberedMax);
    s = gameReducer(s, { type: 'hideMismatch' });
    expect(s.rememberedMax).toBe(2);
  });

  it('human lucky pair does not spike the max or the missed counter either', () => {
    const [c1, c2] = ids(2);
    const s = f(f(s0, c1), c2);
    expect(rememberedCards(s)).toBe(0);
    expect(s.rememberedMax).toBe(0);
    expect(s.missed).toBe(0);
  });
});

describe('botCertainSweep / finishBotSweep', () => {
  const vsGame = (pairs: number, seed: number) => initGame(createDeck(pairs, seed), true);
  const pairIds = (s: GameState, pairId: number) => s.cards.filter((c) => c.pairId === pairId).map((c) => c.id);

  it('is false for solo, on the human turn, when won and with a fully unknown pair', () => {
    const s = vsGame(3, 1);
    expect(botCertainSweep({ ...s, currentPlayer: 1 })).toBe(false); // nothing seen
    const seenAll = s.cards.map((c) => c.id);
    expect(botCertainSweep({ ...s, currentPlayer: 1, seen: seenAll })).toBe(true);
    expect(botCertainSweep({ ...s, currentPlayer: 0, seen: seenAll })).toBe(false);
    expect(botCertainSweep({ ...s, versus: false, currentPlayer: 1, seen: seenAll })).toBe(false);
    expect(botCertainSweep({ ...s, currentPlayer: 1, seen: seenAll, phase: 'won' })).toBe(false);
    const oneEach = [0, 1, 2].map((p) => pairIds(s, p)[0]!);
    expect(botCertainSweep({ ...s, currentPlayer: 1, seen: oneEach })).toBe(true);
    expect(botCertainSweep({ ...s, currentPlayer: 1, seen: oneEach.slice(0, 2) })).toBe(false);
  });

  it('a lone face-up card does not vouch for its own pair', () => {
    const s = vsGame(3, 1);
    const [a1] = pairIds(s, 0) as [number];
    const others = [1, 2].map((p) => pairIds(s, p)[0]!);
    const up = { ...s, currentPlayer: 1 as const, seen: [a1, ...others], cards: s.cards.map((c) => (c.id === a1 ? { ...c, status: 'up' as const } : c)) };
    expect(botCertainSweep(up)).toBe(false);
    expect(botCertainSweep({ ...up, seen: [...up.seen, pairIds(s, 0)[1]!] })).toBe(true);
  });

  it('holds right after a human mismatch hands over the turn', () => {
    const s = vsGame(2, 3);
    const a = pairIds(s, 0)[0]!;
    const b = pairIds(s, 1)[0]!;
    const mid = gameReducer(gameReducer(s, { type: 'flip', cardId: a, now: 1 }), { type: 'flip', cardId: b, now: 1 });
    expect(mid.pendingMismatch).not.toBeNull();
    expect(mid.currentPlayer).toBe(1);
    expect(botCertainSweep(mid)).toBe(true);
  });

  it('really clears the board without a mismatch whenever it says true (simulated, many games)', () => {
    let certain = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const pairs = 3 + (seed % 6);
      let s = vsGame(pairs, seed);
      const rng = mulberry32(seed);
      for (let guard = 0; guard < 2000 && s.phase !== 'won'; guard++) {
        if (s.pendingMismatch) {
          if (botCertainSweep(s)) {
            certain++;
            // play the computer out with its real policy
            let sim = s;
            let mismatches = 0;
            for (let g = 0; g < 500 && sim.phase !== 'won'; g++) {
              if (sim.pendingMismatch) {
                mismatches++;
                sim = gameReducer(sim, { type: 'hideMismatch' });
              } else sim = gameReducer(sim, { type: 'flip', cardId: chooseBotFlip(sim, seed), now: 9 });
            }
            const fast = gameReducer(s, { type: 'finishBotSweep', now: 9 });
            // the pending human mismatch is the only one allowed
            expect(mismatches).toBe(1);
            expect(sim.phase).toBe('won');
            expect(fast.phase).toBe('won');
            expect(fast.pairs).toEqual(sim.pairs);
            expect(fast.matchedPairs).toBe(sim.matchedPairs);
            expect(fast.moves).toBe(sim.moves);
            expect(fast.missed).toBe(sim.missed);
            expect(fast.rememberedMax).toBe(sim.rememberedMax);
            expect(fast.cards.map((c) => [c.status, c.owner])).toEqual(sim.cards.map((c) => [c.status, c.owner]));
            break;
          }
          s = gameReducer(s, { type: 'hideMismatch' });
          continue;
        }
        if (botCertainSweep(s)) {
          certain++;
          let sim = s;
          for (let g = 0; g < 500 && sim.phase !== 'won'; g++) {
            expect(sim.pendingMismatch).toBeNull(); // the computer never mismatches
            sim = gameReducer(sim, { type: 'flip', cardId: chooseBotFlip(sim, seed + g), now: 9 });
          }
          const fast = gameReducer(s, { type: 'finishBotSweep', now: 9 });
          expect(sim.phase).toBe('won');
          expect(fast.pairs).toEqual(sim.pairs);
          expect(fast.moves).toBe(sim.moves);
          expect(fast.rememberedMax).toBe(sim.rememberedMax);
          expect(fast.cards.map((c) => [c.status, c.owner])).toEqual(sim.cards.map((c) => [c.status, c.owner]));
          break;
        }
        const down = s.cards.filter((c) => c.status === 'down');
        const botTurn = s.currentPlayer === 1;
        const id = botTurn ? chooseBotFlip(s, seed) : (down[Math.floor(rng() * down.length)] as { id: number }).id;
        s = gameReducer(s, { type: 'flip', cardId: id, now: 1 });
      }
    }
    expect(certain).toBeGreaterThan(50);
  });

  it('awards the rest to the computer, ends the game, and does nothing when the condition is false', () => {
    const s = vsGame(3, 1);
    expect(gameReducer({ ...s, currentPlayer: 1 }, { type: 'finishBotSweep', now: 5 })).toEqual({ ...s, currentPlayer: 1 });
    const ready = { ...s, currentPlayer: 1 as const, seen: s.cards.map((c) => c.id) };
    const done = gameReducer(ready, { type: 'finishBotSweep', now: 5 });
    expect(done.phase).toBe('won');
    expect(done.pairs).toEqual([0, 3]);
    expect(done.matchedPairs).toBe(3);
    expect(done.cards.every((c) => c.status === 'matched' && c.owner === 1)).toBe(true);
    expect(done.finishedAt).toBe(5);
  });
});
