import { DIFFICULTIES, type DifficultyId } from '../../game/types';

export const MODE_KEY = 'memory.mode.v1';
export const TALLY_KEY = 'memory.tally.v1';

export type Mode = 'solo' | 'versus';
export type Outcome = 'win' | 'loss' | 'draw';
export type TallyEntry = Record<Outcome, number>;
export type Tally = Partial<Record<DifficultyId, TallyEntry>>;

const isId = (x: string): x is DifficultyId => DIFFICULTIES.some((d) => d.id === x);
const count = (x: unknown) => (typeof x === 'number' && Number.isInteger(x) && x >= 0 ? x : 0);

function defaultStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadMode(storage: Storage | null = defaultStorage()): Mode {
  try {
    const v = storage?.getItem(MODE_KEY);
    if (v === 'solo' || v === 'versus') return v;
  } catch {
    /* ignore */
  }
  return 'solo';
}

export function saveMode(storage: Storage | null = defaultStorage(), mode: Mode): void {
  try {
    storage?.setItem(MODE_KEY, mode);
  } catch {
    /* ignore */
  }
}

/** Outcome from the human's point of view; `pairs` is [human, computer]. */
export function outcomeOf(pairs: readonly [number, number]): Outcome {
  return pairs[0] > pairs[1] ? 'win' : pairs[0] < pairs[1] ? 'loss' : 'draw';
}

export function parseTally(raw: string | null): Tally {
  if (!raw) return {};
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof data !== 'object' || data === null || (data as { v?: unknown }).v !== 1) return {};
  const t = (data as { tally?: unknown }).tally;
  if (typeof t !== 'object' || t === null || Array.isArray(t)) return {};
  const out: Tally = {};
  for (const [id, e] of Object.entries(t)) {
    if (!isId(id) || typeof e !== 'object' || e === null) continue;
    const r = e as Record<string, unknown>;
    const entry = { win: count(r.win), loss: count(r.loss), draw: count(r.draw) };
    if (entry.win + entry.loss + entry.draw > 0) out[id] = entry;
  }
  return out;
}

export function recordOutcome(tally: Tally, id: DifficultyId, outcome: Outcome): Tally {
  const prev = tally[id] ?? { win: 0, loss: 0, draw: 0 };
  return { ...tally, [id]: { ...prev, [outcome]: prev[outcome] + 1 } };
}

export function loadTally(storage: Storage | null = defaultStorage()): Tally {
  try {
    return parseTally(storage?.getItem(TALLY_KEY) ?? null);
  } catch {
    return {};
  }
}

export function saveTally(storage: Storage | null = defaultStorage(), tally: Tally): void {
  try {
    storage?.setItem(TALLY_KEY, JSON.stringify({ v: 1, tally }));
  } catch {
    /* ignore */
  }
}
