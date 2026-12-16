import { DIFFICULTIES, isLevelId, type DifficultyId, type LevelId } from '../../game/types';

export const SCORES_KEY = 'memory.scores.v1';
export const DIFFICULTY_KEY = 'memory.difficulty.v1';

export interface Best {
  moves?: number;
  timeMs?: number;
}
export type Scores = Partial<Record<LevelId, Best>>;
export interface Result {
  moves: number;
  timeMs: number;
}
export interface RecordOutcome {
  scores: Scores;
  record: { moves: boolean; time: boolean };
  isRecord: boolean;
}

const isId = (x: string): x is DifficultyId => DIFFICULTIES.some((d) => d.id === x);
const isKey = isLevelId;
const isPositiveInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x > 0;

export function parseScores(raw: string | null): Scores {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof data !== 'object' || data === null || (data as { v?: unknown }).v !== 1) return {};
  const best = (data as { best?: unknown }).best;
  if (typeof best !== 'object' || best === null || Array.isArray(best)) return {};
  const out: Scores = {};
  for (const [id, entry] of Object.entries(best)) {
    if (!isKey(id) || typeof entry !== 'object' || entry === null) continue;
    const { moves, timeMs } = entry as Record<string, unknown>;
    const b: Best = {};
    if (isPositiveInt(moves)) b.moves = moves;
    if (isPositiveInt(timeMs)) b.timeMs = timeMs;
    if (b.moves !== undefined || b.timeMs !== undefined) out[id] = b;
  }
  return out;
}

export function recordResult(scores: Scores, id: LevelId, result: Result): RecordOutcome {
  const prev = scores[id] ?? {};
  const moves = prev.moves === undefined || result.moves < prev.moves;
  const time = prev.timeMs === undefined || result.timeMs < prev.timeMs;
  if (!moves && !time) return { scores, record: { moves, time }, isRecord: false };
  const next: Best = {
    moves: moves ? result.moves : prev.moves,
    timeMs: time ? result.timeMs : prev.timeMs,
  };
  return { scores: { ...scores, [id]: next }, record: { moves, time }, isRecord: true };
}

function defaultStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadScores(storage: Storage | null = defaultStorage()): Scores {
  try {
    return parseScores(storage?.getItem(SCORES_KEY) ?? null);
  } catch {
    return {};
  }
}

export function saveScores(storage: Storage | null = defaultStorage(), scores: Scores): void {
  try {
    storage?.setItem(SCORES_KEY, JSON.stringify({ v: 1, best: scores }));
  } catch {
    /* storage unavailable or full: scores just won't persist */
  }
}

export function loadLastDifficulty(storage: Storage | null = defaultStorage()): DifficultyId {
  try {
    const v = storage?.getItem(DIFFICULTY_KEY);
    if (v && isId(v)) return v;
  } catch {
    /* ignore */
  }
  return 'latwy';
}

export function saveLastDifficulty(storage: Storage | null = defaultStorage(), id: DifficultyId): void {
  try {
    storage?.setItem(DIFFICULTY_KEY, id);
  } catch {
    /* ignore */
  }
}
