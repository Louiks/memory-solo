import { shuffle } from '../../game/rng';

export const MIN_PAIRS = 4;
const PRESETS = [8, 12, 18] as const;

/** Pair counts the player can choose: presets that fit, plus "all photos" (min 4). */
export function pairOptions(photoCount: number): number[] {
  if (photoCount < MIN_PAIRS) return [];
  const opts = PRESETS.filter((p) => p < photoCount) as number[];
  return [...opts, photoCount];
}

/** A valid pair count for `photoCount` photos: the choice if allowed, else the nearest allowed. */
export function clampPairs(choice: number, photoCount: number): number {
  const opts = pairOptions(photoCount);
  if (opts.includes(choice)) return choice;
  return opts.find((o) => o >= choice) ?? opts[opts.length - 1] ?? MIN_PAIRS;
}

/** Random subset of `count` distinct ids (all of them when fewer), deterministic per seed. */
export function pickSubset(ids: readonly number[], count: number, seed: number): number[] {
  return shuffle(ids, seed).slice(0, count);
}
