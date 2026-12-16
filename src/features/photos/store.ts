/** Photos live only in this device's IndexedDB; nothing here talks to the network. */
export const PHOTO_DB_NAME = 'memory-photos-v1';
const STORE = 'photos';
const BACK_STORE = 'back';
const BACK_KEY = 'card-back';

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
  /** The owner's own card back image (one, kept apart from the photos). */
  getBack(): Promise<NewPhoto | null>;
  setBack(photo: NewPhoto): Promise<void>;
  removeBack(): Promise<void>;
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
      const req = factory.open(PHOTO_DB_NAME, 2);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
        if (!db.objectStoreNames.contains(BACK_STORE)) db.createObjectStore(BACK_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  };
  const tx = async (mode: IDBTransactionMode, store = STORE) => (await open()).transaction(store, mode);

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
    async getBack() {
      const t = await tx('readonly', BACK_STORE);
      const v = await wrap(t.objectStore(BACK_STORE).get(BACK_KEY) as IDBRequest<NewPhoto | undefined>);
      return v ? { data: v.data, type: v.type } : null;
    },
    async setBack(photo) {
      const t = await tx('readwrite', BACK_STORE);
      t.objectStore(BACK_STORE).put({ data: photo.data, type: photo.type }, BACK_KEY);
      await done(t);
    },
    async removeBack() {
      const t = await tx('readwrite', BACK_STORE);
      t.objectStore(BACK_STORE).delete(BACK_KEY);
      await done(t);
    },
  };
}
