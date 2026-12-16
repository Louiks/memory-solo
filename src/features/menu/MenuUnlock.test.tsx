import 'fake-indexeddb/auto';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { zipSync } from 'fflate';
import { MenuScreen } from './MenuScreen';
import { loadPhotoPrefs, savePhotoPrefs } from '../photos/prefs';
import { encryptVault, encryptVaultWithSalt } from '../photos/vault';
import { idbKeyVault } from '../photos/vaultkey';
import type { PhotoStore, StoredPhoto } from '../photos/store';

vi.mock('../photos/image', () => ({
  squarePhoto: vi.fn(async () => ({ data: new ArrayBuffer(1), type: 'image/jpeg' })),
  backPhoto: vi.fn(async () => ({ data: new ArrayBuffer(2), type: 'image/jpeg' })),
}));

function fakeStore(initial: StoredPhoto[] = []): PhotoStore {
  let items: StoredPhoto[] = [...initial];
  let next = 100;
  let back: { data: ArrayBuffer; type: string } | null = null;
  return {
    list: async () => [...items],
    add: async (ps) => ps.map((p) => { items = [...items, { ...p, id: next, createdAt: 0 }]; return next++; }),
    remove: async (id) => { items = items.filter((p) => p.id !== id); },
    clear: async () => { items = []; },
    getBack: async () => back,
    setBack: async (p) => { back = p; },
    removeBack: async () => { back = null; },
  };
}

const bundle = (pw: string, n = 6) =>
  encryptVault(zipSync({ ...Object.fromEntries(Array.from({ length: n }, (_, i) => [`${String(i + 1).padStart(2, '0')}.jpg`, new Uint8Array([i + 1])])), 'tyl.jpg': new Uint8Array([9]) }), pw);

beforeEach(async () => {
  localStorage.clear();
  await idbKeyVault.clear();
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});

const switchTo = (name: 'Emotikony' | 'Zdjęcia') => screen.getByRole('button', { name });
const pressed = (name: 'Emotikony' | 'Zdjęcia') => switchTo(name).getAttribute('aria-pressed') === 'true';

describe('card set switch: locked Zdjęcia', () => {
  it('asks for the password inline; a wrong one shows a message and the switch stays on Emotikony', async () => {
    const b = await bundle('dummy-ok');
    render(<MenuScreen onPlay={vi.fn()} onPlayPhotos={vi.fn()} store={fakeStore()} loadVault={async () => b} />);
    await userEvent.click(switchTo('Zdjęcia'));
    await userEvent.type(screen.getByLabelText('Hasło'), 'zle');
    await userEvent.click(screen.getByRole('button', { name: 'Odblokuj' }));
    expect(await screen.findByText('Nieprawidłowe hasło.')).toBeInTheDocument();
    expect(pressed('Emotikony')).toBe(true);
    expect(pressed('Zdjęcia')).toBe(false);
    expect(loadPhotoPrefs().unlocked).toBe(false);
  });

  it('shows the unavailable message when the site has no bundle', async () => {
    render(<MenuScreen onPlay={vi.fn()} onPlayPhotos={vi.fn()} store={fakeStore()} loadVault={async () => null} />);
    await userEvent.click(switchTo('Zdjęcia'));
    await userEvent.type(screen.getByLabelText('Hasło'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Odblokuj' }));
    expect(await screen.findByText('Zdjęcia z hasłem nie są dostępne w tej wersji aplikacji.')).toBeInTheDocument();
    expect(pressed('Emotikony')).toBe(true);
  });

  it('right password imports, selects Zdjęcia, plays any level with photos and never asks again', async () => {
    const b = await bundle('dummy-ok');
    const store = fakeStore();
    const onPlayPhotos = vi.fn();
    const onPlay = vi.fn();
    const { unmount } = render(<MenuScreen onPlay={onPlay} onPlayPhotos={onPlayPhotos} store={store} loadVault={async () => b} />);
    await userEvent.click(switchTo('Zdjęcia'));
    await userEvent.type(screen.getByLabelText('Hasło'), 'dummy-ok');
    await userEvent.click(screen.getByRole('button', { name: 'Odblokuj' }));
    await waitFor(() => expect(pressed('Zdjęcia')).toBe(true));
    expect(screen.queryByLabelText('Hasło')).toBeNull();
    expect(await store.list()).toHaveLength(6);
    expect(await store.getBack()).not.toBeNull();
    expect(loadPhotoPrefs()).toMatchObject({ unlocked: true, cardSet: 'photos' });
    expect(await idbKeyVault.load()).not.toBeNull();
    await userEvent.click(screen.getByRole('radio', { name: /Średni/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Graj' }));
    expect(onPlay).not.toHaveBeenCalled();
    expect(onPlayPhotos).toHaveBeenCalledTimes(1);
    expect(onPlayPhotos.mock.calls[0]![0]).toBe('sredni');
    expect(onPlayPhotos.mock.calls[0]![1]).toMatchObject({ pairs: 6 }); // only 6 photos in this fake bundle: pairs capped
    expect(onPlayPhotos.mock.calls[0]![1].photos).toHaveLength(6);
    unmount();

    // Later visit: switching is instant, no password field.
    render(<MenuScreen onPlay={vi.fn()} onPlayPhotos={vi.fn()} store={store} loadVault={async () => b} />);
    expect(pressed('Zdjęcia')).toBe(true);
    await userEvent.click(switchTo('Emotikony'));
    await userEvent.click(switchTo('Zdjęcia'));
    expect(pressed('Zdjęcia')).toBe(true);
    expect(screen.queryByLabelText('Hasło')).toBeNull();
  });

  it('a device that already has photos counts as unlocked', async () => {
    const store = fakeStore([{ id: 1, data: new ArrayBuffer(1), type: 'image/jpeg', createdAt: 0 }]);
    render(<MenuScreen onPlay={vi.fn()} onPlayPhotos={vi.fn()} store={store} loadVault={async () => null} />);
    await waitFor(() => expect(loadPhotoPrefs().unlocked).toBe(true));
    await userEvent.click(switchTo('Zdjęcia'));
    expect(pressed('Zdjęcia')).toBe(true);
    expect(screen.queryByLabelText('Hasło')).toBeNull();
  });
});

describe('new photos.bin reaches an unlocked device', () => {
  const unlockOnce = async (store: PhotoStore, b: Uint8Array) => {
    const { unmount } = render(<MenuScreen onPlay={vi.fn()} onPlayPhotos={vi.fn()} store={store} loadVault={async () => b} />);
    await userEvent.click(switchTo('Zdjęcia'));
    await userEvent.type(screen.getByLabelText('Hasło'), 'dummy-ok');
    await userEvent.click(screen.getByRole('button', { name: 'Odblokuj' }));
    await waitFor(() => expect(pressed('Zdjęcia')).toBe(true));
    unmount();
  };

  it('replaces (not duplicates) the photos silently using the stored key', async () => {
    // Same password, same salt (the deploy script uses a fixed salt) -> the stored derived key opens the new bundle.
    const first = await bundle('dummy-ok', 6);
    const store = fakeStore();
    await unlockOnce(store, first);
    expect(await store.list()).toHaveLength(6);
    const hash1 = loadPhotoPrefs().bundleHash;
    const second = await bundleWithSalt(first, 8);
    render(<MenuScreen onPlay={vi.fn()} onPlayPhotos={vi.fn()} store={store} loadVault={async () => second} />);
    await waitFor(async () => expect(await store.list()).toHaveLength(8));
    expect(loadPhotoPrefs().bundleHash).not.toBe(hash1);
    expect(screen.queryByLabelText('Hasło')).toBeNull();
  });

  it('does nothing when the bundle is unchanged', async () => {
    const first = await bundle('dummy-ok', 6);
    const store = fakeStore();
    await unlockOnce(store, first);
    const ids = (await store.list()).map((p) => p.id);
    render(<MenuScreen onPlay={vi.fn()} onPlayPhotos={vi.fn()} store={store} loadVault={async () => first} />);
    await new Promise((r) => setTimeout(r, 50));
    expect((await store.list()).map((p) => p.id)).toEqual(ids);
  });

  it('asks for the password once when there is no usable key (older device)', async () => {
    savePhotoPrefs({ unlocked: true });
    const b = await bundle('dummy-ok', 6);
    const store = fakeStore([{ id: 1, data: new ArrayBuffer(1), type: 'image/jpeg', createdAt: 0 }]);
    render(<MenuScreen onPlay={vi.fn()} onPlayPhotos={vi.fn()} store={store} loadVault={async () => b} />);
    expect(await screen.findByText(/Są nowe zdjęcia/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Hasło'), 'dummy-ok');
    await userEvent.click(screen.getByRole('button', { name: 'Odblokuj' }));
    await waitFor(async () => expect(await store.list()).toHaveLength(6));
    expect(screen.queryByLabelText('Hasło')).toBeNull();
  });
});

/** A "new deploy": same password and the same salt as `like`, other content. */
const bundleWithSalt = (like: Uint8Array, n: number) =>
  encryptVaultWithSalt(zipSync({ ...Object.fromEntries(Array.from({ length: n }, (_, i) => [`${String(i + 1).padStart(2, '0')}.jpg`, new Uint8Array([i + 1])])), 'tyl.jpg': new Uint8Array([9]) }), 'dummy-ok', like.slice(5, 21));
