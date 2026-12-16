import { mulberry32 } from './rng';
import type { GameState } from './reducer';

/**
 * Pure policy of the computer opponent ("Komputer"): perfect memory, no mistakes.
 * Memory is `state.seen` (every card that was ever face up, the human's and its own).
 *
 * Returns the id of the next card to flip. Call it only when it is the bot's turn and the board is not locked.
 * 1. A known unmatched pair is taken (first card of the pair, then its partner).
 * 2. Otherwise flip an unknown card; if its symbol is already known elsewhere the next flip is that match.
 * 3. Otherwise flip another unknown card. A known card is flipped only when no unknown card is left.
 * Ties between unknown cards are broken by a PRNG seeded from `seed` and the amount of knowledge, so a given
 * (state, seed) always gives the same answer.
 */
export function chooseBotFlip(state: GameState, seed: number): number {
  const seen = new Set(state.seen);
  const down = state.cards.filter((c) => c.status === 'down');
  const up = state.cards.find((c) => c.status === 'up');

  if (up) {
    const partner = down.find((c) => c.pairId === up.pairId);
    if (partner && seen.has(partner.id)) return partner.id;
  } else {
    const known = down.filter((c) => seen.has(c.id));
    const pairedFirst = known.find((c) => known.some((o) => o.id !== c.id && o.pairId === c.pairId));
    if (pairedFirst) return pairedFirst.id;
  }

  const unknown = down.filter((c) => !seen.has(c.id));
  const pool = unknown.length > 0 ? unknown : down;
  if (pool.length === 0) throw new Error('No card left to flip');
  const rng = mulberry32((seed + state.seen.length * 7919 + state.moves * 104729) >>> 0);
  return (pool[Math.floor(rng() * pool.length)] as { id: number }).id;
}
