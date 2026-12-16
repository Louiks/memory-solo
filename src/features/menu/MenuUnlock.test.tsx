import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { zipSync } from 'fflate';
import { MenuScreen } from './MenuScreen';
import { loadPhotoPrefs } from '../photos/prefs';
import { encryptVault } from '../photos/vault';
import type { PhotoStore, StoredPhoto } from '../photos/store';

vi.mock('../photos/image', () => ({
  squarePhoto: vi.fn(async () => ({ data: new ArrayBuffer(1), type: 'image/jpeg' })),
  backPhoto: vi.fn(async () => ({ data: new ArrayBuffer(2), type: 'image/jpeg' })),
}));

function fakeStore(): PhotoStore {
  let items: StoredPhoto[] = [];
  let next = 1;
  let back: { data: ArrayBuffer; type: string } | null = null;
  return {
    list: async () => [...items],
    add: async (ps) => ps.map((p) => { items = [...items, { ...p, id: next, createdAt: 0 }]; return next++; }),
    remove: async () => {},
    clear: async () => {},
    getBack: async () => back,
    setBack: async (p) => { back = p; },
    removeBack: async () => { back = null; },
  };
}

const bundle = (pw: string) =>
  encryptVault(zipSync({ ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`0${i + 1}.jpg`, new Uint8Array([i + 1])])), 'tyl.jpg': new Uint8Array([9]) }), pw);

beforeEach(() => {
  localStorage.clear();
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});

describe('menu tile "Moje karty"', () => {
  it('is locked at first and asks for the password in place; wrong password shows a message', async () => {
    const b = await bundle('dummy-ok');
    render(<MenuScreen onPlay={vi.fn()} onPhotos={vi.fn()} onPlayPhotos={vi.fn()} store={fakeStore()} loadVault={async () => b} />);
    const tile = screen.getByRole('radio', { name: /Moje karty 🔒/ });
    expect(tile).not.toBeChecked();
    await userEvent.click(tile);
    await userEvent.type(screen.getByLabelText('Hasło'), 'zle');
    await userEvent.click(screen.getByRole('button', { name: 'Odblokuj' }));
    expect(await screen.findByText('Nieprawidłowe hasło.')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Moje karty 🔒/ })).not.toBeChecked();
  });

  it('shows the unavailable message when the site has no bundle', async () => {
    render(<MenuScreen onPlay={vi.fn()} onPhotos={vi.fn()} onPlayPhotos={vi.fn()} store={fakeStore()} loadVault={async () => null} />);
    await userEvent.click(screen.getByRole('radio', { name: /Moje karty 🔒/ }));
    await userEvent.type(screen.getByLabelText('Hasło'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Odblokuj' }));
    expect(await screen.findByText('Zdjęcia z hasłem nie są dostępne w tej wersji aplikacji.')).toBeInTheDocument();
  });

  it('right password imports, unlocks and selects the tile; Graj starts the photo level; never asks again', async () => {
    const b = await bundle('dummy-ok');
    const store = fakeStore();
    const onPlayPhotos = vi.fn();
    const { unmount } = render(<MenuScreen onPlay={vi.fn()} onPhotos={vi.fn()} onPlayPhotos={onPlayPhotos} store={store} loadVault={async () => b} />);
    await userEvent.click(screen.getByRole('radio', { name: /Moje karty 🔒/ }));
    await userEvent.type(screen.getByLabelText('Hasło'), 'dummy-ok');
    await userEvent.click(screen.getByRole('button', { name: 'Odblokuj' }));
    const tile = await screen.findByRole('radio', { name: /^Moje karty(?!.*🔒)/s });
    expect(tile).toBeChecked();
    expect(screen.queryByLabelText('Hasło')).toBeNull();
    expect(await store.list()).toHaveLength(6);
    expect(await store.getBack()).not.toBeNull();
    expect(loadPhotoPrefs()).toMatchObject({ unlocked: true, lastIsPhotos: true });
    await userEvent.click(screen.getByRole('button', { name: 'Graj' }));
    expect(onPlayPhotos).toHaveBeenCalledTimes(1);
    expect(onPlayPhotos.mock.calls[0]![0]).toMatchObject({ pairs: 6 });
    expect(onPlayPhotos.mock.calls[0]![0].photos).toHaveLength(6);
    unmount();

    // Later visit: just selects, no password field.
    render(<MenuScreen onPlay={vi.fn()} onPhotos={vi.fn()} onPlayPhotos={vi.fn()} store={store} loadVault={async () => b} />);
    await userEvent.click(screen.getByRole('radio', { name: /Łatwy/ }));
    await userEvent.click(screen.getByRole('radio', { name: /Moje karty/ }));
    expect(screen.getByRole('radio', { name: /Moje karty/ })).toBeChecked();
    expect(screen.queryByLabelText('Hasło')).toBeNull();
    expect(screen.getByRole('radio', { name: /Moje karty/ })).not.toHaveTextContent('🔒');
  });
});
