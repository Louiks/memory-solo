import { useCallback, useEffect, useReducer, useState } from 'react';
import { createDeck } from '../../game/deck';
import { elapsedMs, gameReducer, initGame, MISMATCH_DELAY_MS } from '../../game/reducer';
import { getDifficulty, type DifficultyId } from '../../game/types';

const newSeed = () => Math.floor(Math.random() * 2 ** 32);

/** Wires the pure reducer to timers: mismatch flip-back and the running clock. */
export function useGame(initialDifficulty: DifficultyId = 'latwy') {
  const [difficulty, setDifficulty] = useState<DifficultyId>(initialDifficulty);
  const [seed, setSeed] = useState(newSeed);
  const [state, dispatch] = useReducer(gameReducer, undefined, () => initGame(createDeck(getDifficulty(initialDifficulty).pairs, seed)));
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

  const flip = useCallback((cardId: number) => dispatch({ type: 'flip', cardId, now: Date.now() }), []);

  const start = useCallback((d: DifficultyId) => {
    const s = newSeed();
    setDifficulty(d);
    setSeed(s);
    dispatch({ type: 'restart', deck: createDeck(getDifficulty(d).pairs, s) });
  }, []);

  return { state, seed, difficulty, elapsed: elapsedMs(state, now), flip, start };
}
