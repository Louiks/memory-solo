import { MIN_PAIRS, pickSubset } from '../features/photos/subset';
import { shuffle } from './rng';
import type { Card } from './types';

/** Original set of front-face symbols (emoji). */
export const SYMBOLS: readonly string[] = [
  '🦊', '🐙', '🌵', '🍄', '🚀', '🎈', '🍉', '🐢', '🌈', '🎸',
  '🍩', '🦉', '⚓', '🔮', '🐝', '🍋', '🐬', '🦄', '🧩', '🍓',
  '🍎', '🐸', '🌻', '⚽', '🔔', '🍕', '🐧', '🍔', '🚲', '🎲', '🍒', '🐞', '🦋', '🎯', '🐘',
];

/** Creates a shuffled deck of `pairs` pairs. Symbols used are chosen by seed too. */
export function createDeck(pairs: number, seed: number): Card[] {
  if (!Number.isInteger(pairs) || pairs < 1 || pairs > SYMBOLS.length) {
    throw new Error(`Invalid number of pairs: ${pairs}`);
  }
  const symbols = shuffle(SYMBOLS, seed).slice(0, pairs);
  const cards: Card[] = symbols.flatMap((symbol, pairId) => [
    { id: 0, pairId, symbol },
    { id: 0, pairId, symbol },
  ]);
  return shuffle(cards, seed + 1).map((c, i) => ({ ...c, id: i }));
}

export interface PhotoRef {
  id: number;
  url: string;
}

/** Shuffled deck of `pairs` pairs of the player's photos; a random subset of `photos` is drawn per seed. */
export function createPhotoDeck(photos: readonly PhotoRef[], pairs: number, seed: number): Card[] {
  if (!Number.isInteger(pairs) || pairs < MIN_PAIRS || pairs > photos.length) {
    throw new Error(`Invalid number of photo pairs: ${pairs}`);
  }
  const byId = new Map(photos.map((p) => [p.id, p]));
  const chosen = pickSubset(photos.map((p) => p.id), pairs, seed).map((id) => byId.get(id)!);
  const cards: Card[] = chosen.flatMap((p, pairId) => [
    { id: 0, pairId, symbol: '📷', image: p.url },
    { id: 0, pairId, symbol: '📷', image: p.url },
  ]);
  return shuffle(cards, seed + 1).map((c, i) => ({ ...c, id: i }));
}
