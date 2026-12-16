/** Small on-device preferences of the photo features (localStorage, never leaves the phone). */
export const PHOTO_PREFS_KEY = 'memory.photoprefs.v1';

export interface PhotoPrefs {
  /** Use the owner's card back on all levels, not only on the photo level. */
  backAll: boolean;
  /** The menu's last choice is the photo level (instead of a difficulty). */
  lastIsPhotos: boolean;
  /** The one-time preselection after the first import has already happened. */
  preselected: boolean;
  /** The password bundle (photos.bin) was unlocked on this device: never ask for the password again. */
  unlocked: boolean;
}

export const DEFAULT_PREFS: PhotoPrefs = { backAll: true, lastIsPhotos: false, preselected: false, unlocked: false };

const store = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

export function loadPhotoPrefs(): PhotoPrefs {
  try {
    const o = JSON.parse(store()?.getItem(PHOTO_PREFS_KEY) ?? 'null') as Partial<PhotoPrefs> | null;
    return {
      backAll: typeof o?.backAll === 'boolean' ? o.backAll : DEFAULT_PREFS.backAll,
      lastIsPhotos: o?.lastIsPhotos === true,
      preselected: o?.preselected === true,
      unlocked: o?.unlocked === true,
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

/** After an import: the first time there are enough photos, the menu starts on the photo level. */
export function preselectPhotosAfterImport(photoCount: number, canPlay: (n: number) => boolean): boolean {
  const prefs = loadPhotoPrefs();
  if (prefs.preselected || !canPlay(photoCount)) return false;
  savePhotoPrefs({ preselected: true, lastIsPhotos: true });
  return true;
}
