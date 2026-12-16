import { IDBFactory } from 'fake-indexeddb';
import { PHOTO_DB_NAME, createPhotoStore, type PhotoStore } from './store';

const bytes = (...n: number[]) => new Uint8Array(n).buffer;

describe('photo store (IndexedDB)', () => {
  let store: PhotoStore;
  beforeEach(() => {
    store = createPhotoStore(new IDBFactory());
  });

  it('uses a versioned database name', () => {
    expect(PHOTO_DB_NAME).toBe('memory-photos-v1');
  });

  it('starts empty', async () => {
    expect(await store.list()).toEqual([]);
  });

  it('adds photos and lists them in insertion order with ids', async () => {
    const ids = await store.add([
      { data: bytes(1, 2), type: 'image/jpeg' },
      { data: bytes(3), type: 'image/jpeg' },
    ]);
    expect(ids).toHaveLength(2);
    const all = await store.list();
    expect(all.map((p) => p.id)).toEqual(ids);
    expect(new Uint8Array(all[0]!.data)).toEqual(new Uint8Array([1, 2]));
    expect(all[1]!.type).toBe('image/jpeg');
  });

  it('removes one photo', async () => {
    const [a, b] = await store.add([
      { data: bytes(1), type: 'image/jpeg' },
      { data: bytes(2), type: 'image/jpeg' },
    ]);
    await store.remove(a!);
    expect((await store.list()).map((p) => p.id)).toEqual([b]);
  });

  it('clears everything', async () => {
    await store.add([{ data: bytes(1), type: 'image/jpeg' }]);
    await store.clear();
    expect(await store.list()).toEqual([]);
  });

  it('persists across store instances on the same factory', async () => {
    const factory = new IDBFactory();
    await createPhotoStore(factory).add([{ data: bytes(9), type: 'image/jpeg' }]);
    expect(await createPhotoStore(factory).list()).toHaveLength(1);
  });

  it('stores, replaces and removes the card back apart from the photos', async () => {
    expect(await store.getBack()).toBeNull();
    await store.add([{ data: bytes(1), type: 'image/jpeg' }]);
    await store.setBack({ data: bytes(7, 7), type: 'image/png' });
    await store.setBack({ data: bytes(8), type: 'image/jpeg' });
    const b = await store.getBack();
    expect(b?.type).toBe('image/jpeg');
    expect(new Uint8Array(b!.data)).toEqual(new Uint8Array([8]));
    expect(await store.list()).toHaveLength(1);
    await store.clear();
    expect(await store.getBack()).not.toBeNull();
    await store.removeBack();
    expect(await store.getBack()).toBeNull();
  });

  it('upgrades a v1 database (photos only) keeping the photos', async () => {
    const factory = new IDBFactory();
    await new Promise<void>((res) => {
      const r = factory.open(PHOTO_DB_NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id', autoIncrement: true }).add({ data: bytes(5), type: 'image/jpeg', createdAt: 0 });
      r.onsuccess = () => { r.result.close(); res(); };
    });
    const s = createPhotoStore(factory);
    expect(await s.list()).toHaveLength(1);
    await s.setBack({ data: bytes(1), type: 'image/jpeg' });
    expect(await s.getBack()).not.toBeNull();
  });
});
