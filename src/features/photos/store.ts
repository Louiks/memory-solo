/** Photos live only in this device's IndexedDB; nothing here talks to the network. */
export const PHOTO_DB_NAME = 'memory-photos-v1';
const STORE = 'photos';

export interface NewPhoto {
  data: ArrayBuffer;
  type: string;
}
export interface StoredPhoto extends NewPhoto {
  id: number;
  createdAt: number;
}

export interface PhotoStore {
  list(): Promise<StoredPhoto[]>;
  add(photos: readonly NewPhoto[]): Promise<number[]>;
  remove(id: number): Promise<void>;
  clear(): Promise<void>;
}

const wrap = <T>(req: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const done = (tx: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });

export function createPhotoStore(factory: IDBFactory = indexedDB): PhotoStore {
  let dbPromise: Promise<IDBDatabase> | null = null;
  const open = () => {
    dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
      const req = factory.open(PHOTO_DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  };
  const tx = async (mode: IDBTransactionMode) => (await open()).transaction(STORE, mode);

  return {
    async list() {
      const t = await tx('readonly');
      const all = await wrap(t.objectStore(STORE).getAll() as IDBRequest<StoredPhoto[]>);
      return all.sort((a, b) => a.id - b.id);
    },
    async add(photos) {
      const t = await tx('readwrite');
      const os = t.objectStore(STORE);
      const now = Date.now();
      const ids = await Promise.all(photos.map((p) => wrap(os.add({ data: p.data, type: p.type, createdAt: now }) as IDBRequest<number>)));
      await done(t);
      return ids;
    },
    async remove(id) {
      const t = await tx('readwrite');
      t.objectStore(STORE).delete(id);
      await done(t);
    },
    async clear() {
      const t = await tx('readwrite');
      t.objectStore(STORE).clear();
      await done(t);
    },
  };
}
