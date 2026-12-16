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
