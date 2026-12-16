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
  /** Photo cards: URL of the picture shown on the face (symbol is then a placeholder). */
  image?: string;
}

/** "Moje zdjęcia" game; records are kept per pair count, e.g. `zdjecia-12`. */
export type PhotoLevelId = `zdjecia-${number}`;
/** Key of best scores / versus tally: a built-in level or a photo game with a given pair count. */
export type LevelId = DifficultyId | PhotoLevelId;

export const photoLevelId = (pairs: number): PhotoLevelId => `zdjecia-${pairs}`;

export function isLevelId(x: string): x is LevelId {
  if (DIFFICULTIES.some((d) => d.id === x)) return true;
  return /^zdjecia-[1-9]\d{0,3}$/.test(x);
}
