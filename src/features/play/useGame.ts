import { useCallback, useEffect, useReducer, useState } from 'react';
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
export function useGame(initialDifficulty: DifficultyId = 'latwy', initialVersus = false, photos?: PhotoSpec) {
  const [difficulty, setDifficulty] = useState<DifficultyId>(initialDifficulty);
  const [seed, setSeed] = useState(newSeed);
  const [state, dispatch] = useReducer(gameReducer, undefined, () => initGame(dealDeck(initialDifficulty, photos, seed), initialVersus));
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!state.pendingMismatch) return;
    const t = setTimeout(() => dispatch({ type: 'hideMismatch' }), MISMATCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [state.pendingMismatch]);

  useEffect(() => {
    if (state.phase !== 'playing') return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [state.phase]);

  // Computer turn: one flip per timer tick; every state change re-arms (or, on restart/unmount, clears) the timer.
  const botTurn = state.versus && state.currentPlayer === 1 && state.phase !== 'won';
  useEffect(() => {
    if (!botTurn || state.pendingMismatch) return;
    const t = setTimeout(() => dispatch({ type: 'flip', cardId: chooseBotFlip(state, seed), now: Date.now() }), BOT_FLIP_DELAY_MS);
    return () => clearTimeout(t);
  }, [botTurn, state, seed]);

  const flip = useCallback(
    (cardId: number) => {
      if (botTurn) return;
      dispatch({ type: 'flip', cardId, now: Date.now() });
    },
    [botTurn],
  );

  const start = useCallback((d: DifficultyId) => {
    const s = newSeed();
    setDifficulty(d);
    setSeed(s);
    dispatch({ type: 'restart', deck: dealDeck(d, photos, s), versus: state.versus });
  }, [state.versus, photos]);

  return { state, seed, difficulty, elapsed: elapsedMs(state, now), flip, start, locked: botTurn };
}
