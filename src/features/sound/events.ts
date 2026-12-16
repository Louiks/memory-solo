import type { GameState } from '../../game/reducer';

export type SoundEvent = 'flip' | 'match' | 'mismatch' | 'win';

const upCount = (s: GameState) => s.cards.filter((c) => c.status === 'up').length;

/** Pure: which sounds a state transition should trigger. */
export function soundEvents(prev: GameState, next: GameState): SoundEvent[] {
  if (prev === next || prev.cards.length !== next.cards.length || prev.moves > next.moves) return [];
  const out: SoundEvent[] = [];
  const flipped = next.moves > prev.moves || upCount(next) > upCount(prev) || next.matchedPairs > prev.matchedPairs;
  if (flipped) out.push('flip');
  if (next.matchedPairs > prev.matchedPairs) out.push(next.phase === 'won' && prev.phase !== 'won' ? 'win' : 'match');
  else if (!prev.pendingMismatch && next.pendingMismatch) out.push('mismatch');
  return out;
}
