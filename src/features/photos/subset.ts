import { shuffle } from '../../game/rng';

export const MIN_PAIRS = 4;
/** Random subset of `count` distinct ids (all of them when fewer), deterministic per seed. */
export function pickSubset(ids: readonly number[], count: number, seed: number): number[] {
  return shuffle(ids, seed).slice(0, count);
}
