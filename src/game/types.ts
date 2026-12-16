export type DifficultyId = 'latwy' | 'sredni' | 'trudny' | 'mistrz' | 'ekspert';

export interface Difficulty {
  id: DifficultyId;
  pairs: number;
}

export const DIFFICULTIES: readonly Difficulty[] = [
  { id: 'latwy', pairs: 6 },
  { id: 'sredni', pairs: 8 },
  { id: 'trudny', pairs: 10 },
  { id: 'mistrz', pairs: 15 },
  { id: 'ekspert', pairs: 35 },
];

export function getDifficulty(id: DifficultyId): Difficulty {
  const d = DIFFICULTIES.find((x) => x.id === id);
  if (!d) throw new Error(`Unknown difficulty: ${id}`);
  return d;
}

export interface Card {
  /** Unique id of the card within the deck (0..2n-1 after shuffle order of creation). */
  id: number;
  /** Cards with the same pairId match. */
  pairId: number;
  /** Front face symbol (emoji). */
  symbol: string;
}
