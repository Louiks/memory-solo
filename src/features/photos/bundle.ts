import { backPhoto, squarePhoto } from './image';
import { loadPhotoPrefs, preselectPhotosAfterImport, savePhotoPrefs } from './prefs';
import type { NewPhoto, PhotoStore } from './store';
import { pairOptions } from './subset';
import { BadBundleError, decryptVault, WrongPasswordError } from './vault';
import { extractImagesFromZip, splitBack } from './zip';

/** Zip bytes -> card photos plus the back (tyl* / back*); shared by the file import and the password bundle. */
export async function readZip(bytes: Uint8Array) {
  const { back: zipBack, cards } = splitBack(extractImagesFromZip(bytes));
  const items: NewPhoto[] = [];
  let back: NewPhoto | null = null;
  let failed = cards.length === 0 && !zipBack ? 1 : 0;
  if (zipBack) {
    try {
      back = await backPhoto(new Blob([zipBack.data], { type: zipBack.type }));
    } catch {
      failed++;
    }
  }
  for (const img of cards) {
    try {
      items.push(await squarePhoto(new Blob([img.data], { type: img.type })));
    } catch {
      failed++;
    }
  }
  return { items, back, failed };
}

export type UnlockResult = { ok: true; photos: number } | { ok: false; reason: 'unavailable' | 'wrong' | 'error' };

/** The device has the password bundle's cards (unlocked here, or photos were imported before). */
export const isUnlocked = (): boolean => {
  const p = loadPhotoPrefs();
  return p.unlocked || p.preselected;
};

/** Fetches + decrypts photos.bin and imports the photos and the back into the store; remembers the unlock on this device. */
export async function unlockBundle(store: PhotoStore, password: string, loadVault: () => Promise<Uint8Array | null>): Promise<UnlockResult> {
  try {
    const bundle = await loadVault();
    if (!bundle) return { ok: false, reason: 'unavailable' };
    const z = await readZip(await decryptVault(bundle, password));
    if (z.items.length > 0) await store.add(z.items);
    if (z.back) await store.setBack(z.back);
    const all = await store.list();
    if (z.items.length > 0) preselectPhotosAfterImport(all.length, (n) => pairOptions(n).length > 0);
    if (z.items.length === 0 && !z.back) return { ok: false, reason: 'error' };
    savePhotoPrefs({ unlocked: true });
    return { ok: true, photos: all.length };
  } catch (e) {
    return { ok: false, reason: e instanceof WrongPasswordError ? 'wrong' : e instanceof BadBundleError ? 'unavailable' : 'error' };
  }
}
