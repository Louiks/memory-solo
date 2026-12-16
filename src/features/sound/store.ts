import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { GameState } from '../../game/reducer';
import { soundEvents } from './events';
import { loadMuted, saveMuted } from './settings';
import { Sfx } from './sfx';

const sfx = new Sfx();
let muted = loadMuted();
const listeners = new Set<() => void>();

export function setMuted(value: boolean): void {
  muted = value;
  saveMuted(value);
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useMuted = (): boolean => useSyncExternalStore(subscribe, () => muted, () => false);

/** Plays effects for game state transitions. Unlocks audio on the first pointer gesture. */
export function useGameSounds(state: GameState): void {
  const prev = useRef(state);
  useEffect(() => {
    const unlock = () => sfx.unlock();
    window.addEventListener('pointerdown', unlock, { once: true, capture: true });
    return () => window.removeEventListener('pointerdown', unlock, { capture: true });
  }, []);
  useEffect(() => {
    const events = soundEvents(prev.current, state);
    prev.current = state;
    if (muted) return;
    sfx.unlock();
    events.forEach((e) => sfx.play(e));
  }, [state]);
}
