/** Password-protected photo bundle (dist/photos.bin, made at deploy time): "MSP1" | v1 | salt16 | iv12 | AES-GCM ciphertext+tag. */
export const VAULT_URL = `${import.meta.env.BASE_URL}photos.bin`;
export const PBKDF2_ITERATIONS = 600_000;
const MAGIC = [0x4d, 0x53, 0x50, 0x31];
const HEADER = 4 + 1 + 16 + 12;

export interface VaultHeader {
  version: number;
  salt: Uint8Array;
  iv: Uint8Array;
  body: Uint8Array;
}

export class WrongPasswordError extends Error {}
export class BadBundleError extends Error {}

export function parseVault(bytes: Uint8Array): VaultHeader {
  if (bytes.length <= HEADER + 16 || MAGIC.some((m, i) => bytes[i] !== m) || bytes[4] !== 1) throw new BadBundleError();
  return { version: bytes[4]!, salt: bytes.slice(5, 21), iv: bytes.slice(21, 33), body: bytes.slice(33) };
}

const keyFor = async (password: string, salt: Uint8Array, iterations: number) => {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
};

/** The (non-extractable) AES key a password gives for this bundle's salt; it can be kept instead of the password. */
export const deriveVaultKey = (bytes: Uint8Array, password: string, iterations = PBKDF2_ITERATIONS): Promise<CryptoKey> =>
  keyFor(password, parseVault(bytes).salt, iterations);

/** Decrypts a bundle with an already derived key. */
export async function decryptVaultWithKey(bytes: Uint8Array, key: CryptoKey): Promise<Uint8Array> {
  const h = parseVault(bytes);
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: h.iv as BufferSource }, key, h.body as BufferSource));
  } catch {
    throw new WrongPasswordError();
  }
}

/** Decrypts a bundle into the zip bytes it holds. */
export async function decryptVault(bytes: Uint8Array, password: string, iterations = PBKDF2_ITERATIONS): Promise<Uint8Array> {
  return decryptVaultWithKey(bytes, await deriveVaultKey(bytes, password, iterations));
}

/** SHA-256 of the bundle file (hex): its version. */
export async function bundleHash(bytes: Uint8Array): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource));
  return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Counterpart of the deploy script (used by tests). */
export async function encryptVault(zip: Uint8Array, password: string, iterations = PBKDF2_ITERATIONS): Promise<Uint8Array> {
  return encryptVaultWithSalt(zip, password, crypto.getRandomValues(new Uint8Array(16)), iterations);
}

/** As encryptVault with a given salt (the deploy script uses a fixed one, so a stored key opens later bundles). */
export async function encryptVaultWithSalt(zip: Uint8Array, password: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, await keyFor(password, salt, iterations), zip as BufferSource));
  return Uint8Array.from([...MAGIC, 1, ...salt, ...iv, ...ct]);
}

/** Fetches the bundle (always revalidated with the server: an unchanged file is a cheap 304);  null when the site has none (404, or a SPA fallback that is not a bundle). */
export async function fetchVault(url = VAULT_URL, fetcher: typeof fetch = fetch): Promise<Uint8Array | null> {
  try {
    const r = await fetcher(url, { cache: 'no-cache' });
    if (!r.ok) return null;
    const bytes = new Uint8Array(await r.arrayBuffer());
    parseVault(bytes);
    return bytes;
  } catch {
    return null;
  }
}
