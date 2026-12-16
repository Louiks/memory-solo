export const SOUND_KEY = 'memory.sound.v1';

interface Stored {
  muted: boolean;
}

/** Reads the mute flag; defaults to sound on, tolerates missing/corrupt storage. */
export function loadMuted(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): boolean {
  try {
    const raw = storage?.getItem(SOUND_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<Stored> | null;
    return parsed?.muted === true;
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean, storage: Pick<Storage, 'setItem'> | undefined = safeStorage()): void {
  try {
    storage?.setItem(SOUND_KEY, JSON.stringify({ muted } satisfies Stored));
  } catch {
    // storage unavailable (private mode / quota): setting just won't persist
  }
}

function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}
