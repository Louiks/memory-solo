/** Small on-device preferences of the photo set (localStorage, never leaves the phone). */
export const PHOTO_PREFS_KEY = 'memory.photoprefs.v1';

export type CardSet = 'emoji' | 'photos';

export interface PhotoPrefs {
  /** The selected card set of the menu switch. */
  cardSet: CardSet;
  /** The password bundle (photos.bin) was unlocked on this device (or photos were already there): never ask again. */
  unlocked: boolean;
  /** SHA-256 (hex) of the photos.bin that is currently imported; a different hash on the server means new photos. */
  bundleHash: string | null;
}

export const DEFAULT_PREFS: PhotoPrefs = { cardSet: 'emoji', unlocked: false, bundleHash: null };

const store = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export function loadPhotoPrefs(): PhotoPrefs {
  try {
    const o = JSON.parse(store()?.getItem(PHOTO_PREFS_KEY) ?? 'null') as (Partial<PhotoPrefs> & { preselected?: boolean }) | null;
    const unlocked = o?.unlocked === true || o?.preselected === true; // `preselected`: written by older versions after an import
    return {
      cardSet: unlocked && o?.cardSet === 'photos' ? 'photos' : 'emoji',
      unlocked,
      bundleHash: typeof o?.bundleHash === 'string' ? o.bundleHash : null,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePhotoPrefs(patch: Partial<PhotoPrefs>): PhotoPrefs {
  const next = { ...loadPhotoPrefs(), ...patch };
  try {
    store()?.setItem(PHOTO_PREFS_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: preferences just are not remembered */
  }
  return next;
}
