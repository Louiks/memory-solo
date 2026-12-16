import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { chooseBotFlip } from '../../game/bot';
import { createDeck, createPhotoDeck, type PhotoRef } from '../../game/deck';
import { elapsedMs, gameReducer, initGame, MISMATCH_DELAY_MS } from '../../game/reducer';
import { getDifficulty, type DifficultyId } from '../../game/types';

export interface PhotoSpec {
  pairs: number;
  photos: readonly PhotoRef[];
}

const dealDeck = (d: DifficultyId, photos: PhotoSpec | undefined, seed: number) =>
  photos ? createPhotoDeck(photos.photos, photos.pairs, seed) : createDeck(getDifficulty(d).pairs, seed);

const newSeed = () => Math.floor(Math.random() * 2 ** 32);

/** Pause before each computer flip (readable pace); a mismatch adds MISMATCH_DELAY_MS on top. */
export const BOT_FLIP_DELAY_MS = 700;

/** Wires the pure reducer to timers: mismatch flip-back and the running clock. */
export function useGame(initialDifficulty: DifficultyId = 'latwy', initialVersus = false, photos?: PhotoSpec, paused = false) {
  const [difficulty, setDifficulty] = useState<DifficultyId>(initialDifficulty);
  const [seed, setSeed] = useState(newSeed);
  const [state, dispatch] = useReducer(gameReducer, undefined, () => initGame(dealDeck(initialDifficulty, photos, seed), initialVersus));
  const [now, setNow] = useState(() => Date.now());
  // Pause: the clock, the mismatch flip-back and the computer all stop; the time spent paused is not counted.
  const pausedAt = useRef<number | null>(null);
  const [frozenAt, setFrozenAt] = useState<number | null>(null);
  const [pausedTotal, setPausedTotal] = useState(0);
  const started = state.startedAt !== null;
  useEffect(() => {
    if (paused) {
      pausedAt.current = Date.now();
      setFrozenAt(pausedAt.current);
    } else if (pausedAt.current !== null) {
      const spent = started ? Date.now() - pausedAt.current : 0;
      pausedAt.current = null;
      setFrozenAt(null);
      setPausedTotal((t) => t + spent);
      setNow(Date.now());
    }
  }, [paused, started]);

  useEffect(() => {
    if (!state.pendingMismatch || paused) return;
    const t = setTimeout(() => dispatch({ type: 'hideMismatch' }), MISMATCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [state.pendingMismatch, paused]);

  useEffect(() => {
    if (state.phase !== 'playing' || paused) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [state.phase, paused]);

  // Computer turn: one flip per timer tick; every state change re-arms (or, on restart/unmount, clears) the timer.
  const botTurn = state.versus && state.currentPlayer === 1 && state.phase !== 'won';
  useEffect(() => {
    if (!botTurn || state.pendingMismatch || paused) return;
    const t = setTimeout(() => dispatch({ type: 'flip', cardId: chooseBotFlip(state, seed), now: Date.now() }), BOT_FLIP_DELAY_MS);
    return () => clearTimeout(t);
  }, [botTurn, state, seed, paused]);

  const flip = useCallback(
    (cardId: number) => {
      if (botTurn) return;
      dispatch({ type: 'flip', cardId, now: Date.now() });
    },
    [botTurn],
  );

  /** Computer cannot fail any more: award it the rest at once. The game ends, so every pending timer is cleaned up by its effect. */
  const finishSweep = useCallback(() => dispatch({ type: 'finishBotSweep', now: Date.now() }), []);

  const start = useCallback((d: DifficultyId) => {
    const s = newSeed();
    setDifficulty(d);
    setSeed(s);
    setPausedTotal(0);
    dispatch({ type: 'restart', deck: dealDeck(d, photos, s), versus: state.versus });
  }, [state.versus, photos]);

  return { state, seed, difficulty, elapsed: Math.max(0, elapsedMs(state, paused && frozenAt !== null ? frozenAt : now) - pausedTotal), flip, start, finishSweep, locked: botTurn };
}
