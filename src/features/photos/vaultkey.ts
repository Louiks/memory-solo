/** The derived bundle key (never the password) kept in its own small IndexedDB, so a new photos.bin can be re-imported silently. */
const DB = 'memory-vault-v1';
const OS = 'kv';
const KEY = 'bundle-key';

const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(OS);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const run = async <T>(mode: IDBTransactionMode, f: (os: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(OS, mode);
      const req = f(tx.objectStore(OS));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
};

export interface KeyVault {
  load(): Promise<CryptoKey | null>;
  save(key: CryptoKey): Promise<void>;
  clear(): Promise<void>;
}

export const idbKeyVault: KeyVault = {
  load: async () => ((await run('readonly', (os) => os.get(KEY) as IDBRequest<CryptoKey | undefined>)) ?? null),
  save: async (key) => void (await run('readwrite', (os) => os.put(key, KEY))),
  clear: async () => void (await run('readwrite', (os) => os.delete(KEY))),
};
