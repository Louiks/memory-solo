import { backPhoto, squarePhoto } from './image';
import { loadPhotoPrefs, savePhotoPrefs } from './prefs';
import type { NewPhoto, PhotoStore } from './store';
import { BadBundleError, bundleHash, decryptVaultWithKey, deriveVaultKey, WrongPasswordError } from './vault';
import { idbKeyVault, type KeyVault } from './vaultkey';
import { forgetPhotoUrl } from './urls';
import { extractImagesFromZip, splitBack } from './zip';

/** Zip bytes -> card photos plus the back (tyl* / back*) of the password bundle. */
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
export type LoadVault = () => Promise<Uint8Array | null>;

/** The device has the bundle's cards (unlocked here, or photos are already stored). */
export const isUnlocked = (): boolean => loadPhotoPrefs().unlocked;

/** Replaces the stored photos (and the back) with the bundle's: new ones go in first, then the old ones are dropped (no duplicates). */
async function importZip(store: PhotoStore, zip: Uint8Array): Promise<number | null> {
  const z = await readZip(zip);
  if (z.items.length === 0) return null;
  const old = await store.list();
  await store.add(z.items);
  for (const p of old) {
    await store.remove(p.id);
    forgetPhotoUrl(p.id);
  }
  if (z.back) await store.setBack(z.back);
  return z.items.length;
}

/** Fetches + decrypts photos.bin with the password, replaces the photos and remembers the derived key and the bundle version. */
export async function unlockBundle(store: PhotoStore, password: string, loadVault: LoadVault, keys: KeyVault = idbKeyVault): Promise<UnlockResult> {
  try {
    const bundle = await loadVault();
    if (!bundle) return { ok: false, reason: 'unavailable' };
    const key = await deriveVaultKey(bundle, password);
    const n = await importZip(store, await decryptVaultWithKey(bundle, key));
    if (n === null) return { ok: false, reason: 'error' };
    try {
      await keys.save(key);
    } catch {
      /* no key storage: the next new bundle asks for the password again */
    }
    savePhotoPrefs({ unlocked: true, bundleHash: await bundleHash(bundle) });
    return { ok: true, photos: n };
  } catch (e) {
    return { ok: false, reason: e instanceof WrongPasswordError ? 'wrong' : e instanceof BadBundleError ? 'unavailable' : 'error' };
  }
}

/**
 * On start (online): when the server's photos.bin differs from the imported one, re-imports it with the stored key.
 * 'needs-password': changed, but no usable key (older device, or the password / salt changed): ask once.
 */
export type RefreshResult = 'offline' | 'current' | 'updated' | 'needs-password';
export async function refreshBundle(store: PhotoStore, loadVault: LoadVault, keys: KeyVault = idbKeyVault): Promise<RefreshResult> {
  try {
    const bundle = await loadVault();
    if (!bundle) return 'offline';
    const hash = await bundleHash(bundle);
    if (hash === loadPhotoPrefs().bundleHash) return 'current';
    const key = await keys.load().catch(() => null);
    if (!key) return 'needs-password';
    try {
      const n = await importZip(store, await decryptVaultWithKey(bundle, key));
      if (n === null) return 'offline';
    } catch (e) {
      return e instanceof WrongPasswordError ? 'needs-password' : 'offline';
    }
    savePhotoPrefs({ bundleHash: hash });
    return 'updated';
  } catch {
    return 'offline';
  }
}
