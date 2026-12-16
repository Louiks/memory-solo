import { strToU8, unzipSync, zipSync } from 'fflate';
import { BadBundleError, WrongPasswordError, decryptVault, encryptVault, fetchVault, parseVault } from './vault';

const PW = 'dummy-pass-123';
const ITER = 1000;
const zip = () => zipSync({ '01.jpg': new Uint8Array([1, 2]), 'tyl.jpg': new Uint8Array([9]), 'n.txt': strToU8('x') });

describe('photo vault', () => {
  it('round-trips and parses the header', async () => {
    const enc = await encryptVault(zip(), PW, ITER);
    const h = parseVault(enc);
    expect([h.version, h.salt.length, h.iv.length]).toEqual([1, 16, 12]);
    expect(Object.keys(unzipSync(await decryptVault(enc, PW, ITER))).sort()).toEqual(['01.jpg', 'n.txt', 'tyl.jpg']);
  });
  it('ciphertext has no zip magic', async () => {
    const enc = await encryptVault(zip(), PW, ITER);
    expect(Array.from(enc.slice(0, 2))).not.toEqual([0x50, 0x4b]);
    expect(Array.from(enc.slice(33, 35))).not.toEqual([0x50, 0x4b]);
  });
  it('rejects a wrong password', async () => {
    const enc = await encryptVault(zip(), PW, ITER);
    await expect(decryptVault(enc, 'other', ITER)).rejects.toBeInstanceOf(WrongPasswordError);
  });
  it('rejects non-bundles', () => {
    expect(() => parseVault(strToU8('<!doctype html>'.repeat(5)))).toThrow(BadBundleError);
    expect(() => parseVault(new Uint8Array(5))).toThrow(BadBundleError);
  });
  it('fetchVault: null on 404 / html, bytes on a bundle', async () => {
    const enc = await encryptVault(zip(), PW, ITER);
    const mk = (status: number, body: Uint8Array) => (async () => new Response(body as BufferSource, { status })) as typeof fetch;
    expect(await fetchVault('x', mk(404, new Uint8Array(1)))).toBeNull();
    expect(await fetchVault('x', mk(200, strToU8('<html>'.repeat(20))))).toBeNull();
    expect(await fetchVault('x', mk(200, enc))).toHaveLength(enc.length);
  });
});
