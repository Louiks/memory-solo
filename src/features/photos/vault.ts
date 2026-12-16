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

/** Decrypts a bundle into the zip bytes it holds. */
export async function decryptVault(bytes: Uint8Array, password: string, iterations = PBKDF2_ITERATIONS): Promise<Uint8Array> {
  const h = parseVault(bytes);
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: h.iv as BufferSource }, await keyFor(password, h.salt, iterations), h.body as BufferSource);
    return new Uint8Array(plain);
  } catch {
    throw new WrongPasswordError();
  }
}

/** Counterpart of the deploy script (used by tests). */
export async function encryptVault(zip: Uint8Array, password: string, iterations = PBKDF2_ITERATIONS): Promise<Uint8Array> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, await keyFor(password, salt, iterations), zip as BufferSource));
  return Uint8Array.from([...MAGIC, 1, ...salt, ...iv, ...ct]);
}

/** Fetches the bundle; null when the site has none (404, or a SPA fallback that is not a bundle). */
export async function fetchVault(url = VAULT_URL, fetcher: typeof fetch = fetch): Promise<Uint8Array | null> {
  try {
    const r = await fetcher(url, { cache: 'no-store' });
    if (!r.ok) return null;
    const bytes = new Uint8Array(await r.arrayBuffer());
    parseVault(bytes);
    return bytes;
  } catch {
    return null;
  }
}
