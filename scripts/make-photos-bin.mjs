// Deploy-time only: packs the private tiles into dist/photos.bin (AES-256-GCM, PBKDF2-SHA256 600k).
// Runs only when ../memory-solo-private/tiles (NN.jpg + tyl.jpg) and photos-password.txt both exist. Never logs the password.
import { createCipheriv, createHash, pbkdf2Sync } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const priv = join(root, '..', 'memory-solo-private');
const tiles = join(priv, 'tiles');
const pwFile = join(priv, 'photos-password.txt');
if (!existsSync(tiles) || !existsSync(pwFile)) {
  console.log('photos.bin: private inputs missing, skipped');
  process.exit(0);
}
const names = readdirSync(tiles).filter((n) => /^\d\d\.jpg$/.test(n) || n === 'tyl.jpg').sort();
if (names.length === 0) {
  console.log('photos.bin: no tiles, skipped');
  process.exit(0);
}
const password = readFileSync(pwFile, 'utf8').replace(/[\r\n]+$/, '');
const files = Object.fromEntries(names.map((n) => [n, new Uint8Array(readFileSync(join(tiles, n)))]));
// Deterministic on purpose: the same tiles + password give a byte-identical photos.bin, so a device can tell
// "new photos" (file changed) from "same photos", and the key derived from the password once stays valid for every
// later bundle (fixed app salt) and can be reused to update silently. The IV is derived from the plaintext hash:
// same plaintext -> same IV (harmless), different plaintext -> different IV, so a key+IV pair is never reused.
const MTIME = new Date('2020-01-01T00:00:00Z');
const zip = zipSync(Object.fromEntries(Object.entries(files).map(([n, d]) => [n, [d, { level: 0, mtime: MTIME }]])));
const salt = createHash('sha256').update('memory-solo/photos.bin/salt/v1').digest().subarray(0, 16);
const iv = createHash('sha256').update('memory-solo/photos.bin/iv/v1').update(zip).digest().subarray(0, 12);
const key = pbkdf2Sync(password, salt, 600000, 32, 'sha256');
const c = createCipheriv('aes-256-gcm', key, iv);
const body = Buffer.concat([c.update(zip), c.final(), c.getAuthTag()]);
// header: "MSP1" | version 1 | salt(16) | iv(12) | ciphertext+tag
writeFileSync(join(root, 'dist', 'photos.bin'), Buffer.concat([Buffer.from('MSP1'), Buffer.from([1]), salt, iv, body]));
console.log(`photos.bin: ${names.length} files packed and encrypted`);
