import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { strToU8, zipSync } from 'fflate';
import { PhotosScreen } from './PhotosScreen';
import { loadPhotoPrefs } from './prefs';
import { encryptVault } from './vault';
import type { PhotoStore, StoredPhoto } from './store';

vi.mock('./image', () => ({
  squarePhoto: vi.fn(async () => ({ data: new ArrayBuffer(1), type: 'image/jpeg' })),
  backPhoto: vi.fn(async () => ({ data: new ArrayBuffer(2), type: 'image/jpeg' })),
  decodeSheet: vi.fn(async () => document.createElement('canvas')),
  cutSheet: vi.fn(async (_s: unknown, r: number, c: number) => Array.from({ length: r * c }, () => ({ data: new ArrayBuffer(1), type: 'image/jpeg' }))),
  drawSheetPreview: vi.fn(),
}));

function fakeStore(n: number): PhotoStore {
  let items: StoredPhoto[] = Array.from({ length: n }, (_, i) => ({ id: i + 1, data: new ArrayBuffer(1), type: 'image/jpeg', createdAt: 0 }));
  let next = n + 1;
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

beforeEach(() => {
  localStorage.clear();
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});

describe('PhotosScreen', () => {
  it('shows empty hint and no Graj without enough photos', async () => {
    render(<PhotosScreen store={fakeStore(2)} onPlay={vi.fn()} onBack={vi.fn()} />);
    await screen.findByText('Zdjęcia: 2');
    expect(screen.getByText(/co najmniej 4/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Graj' })).toBeNull();
  });

  it('offers pair chips and plays with the chosen count', async () => {
    const onPlay = vi.fn();
    render(<PhotosScreen store={fakeStore(20)} onPlay={onPlay} onBack={vi.fn()} />);
    await screen.findByText('Zdjęcia: 20');
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['8 par', '12 par', '18 par', '20 par']);
    await userEvent.click(screen.getByRole('radio', { name: '8 par' }));
    await userEvent.click(screen.getByRole('button', { name: 'Graj' }));
    expect(onPlay).toHaveBeenCalledWith(expect.objectContaining({ pairs: 8 }));
    expect(onPlay.mock.calls[0]![0].photos).toHaveLength(20);
  });

  it('deletes one photo', async () => {
    render(<PhotosScreen store={fakeStore(5)} onPlay={vi.fn()} onBack={vi.fn()} />);
    await screen.findByText('Zdjęcia: 5');
    await userEvent.click(screen.getByRole('button', { name: 'Usuń zdjęcie 1' }));
    await screen.findByText('Zdjęcia: 4');
  });

  it('imports several images, one photo each', async () => {
    render(<PhotosScreen store={fakeStore(0)} onPlay={vi.fn()} onBack={vi.fn()} />);
    const files = [new File(['a'], 'a.jpg', { type: 'image/jpeg' }), new File(['b'], 'b.jpg', { type: 'image/jpeg' })];
    await userEvent.upload(screen.getByTestId('photo-input'), files);
    await screen.findByText('Zdjęcia: 2');
  });

  it('cuts a single picture as a 6x6 sheet', async () => {
    render(<PhotosScreen store={fakeStore(0)} onPlay={vi.fn()} onBack={vi.fn()} />);
    await userEvent.upload(screen.getByTestId('photo-input'), new File(['a'], 'sheet.png', { type: 'image/png' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Wytnij 36 kart' }));
    await waitFor(() => expect(screen.getByText('Zdjęcia: 36')).toBeInTheDocument());
  });
});

describe('card back and one-tap zip', () => {
  const zipFile = (entries: Record<string, Uint8Array>) => new File([zipSync(entries)], 'karty.zip', { type: 'application/zip' });
  const cards = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${String(i).padStart(2, '0')}.jpg`, new Uint8Array([i + 1])]));

  it('zip with Tyl.JPG: back separated, rest are cards, summary in Polish', async () => {
    render(<PhotosScreen store={fakeStore(0)} onPlay={vi.fn()} onBack={vi.fn()} />);
    await userEvent.upload(screen.getByTestId('photo-input'), zipFile({ ...cards(36), 'Tyl.JPG': new Uint8Array([9]), 'readme.txt': strToU8('x') }));
    await screen.findByText('Zdjęcia: 36');
    expect(screen.getByRole('status')).toHaveTextContent('Dodano 36 zdjęć i tył kart');
    expect(await screen.findByAltText('Podgląd tyłu kart')).toBeInTheDocument();
  });

  it('imports, previews and removes a back image', async () => {
    render(<PhotosScreen store={fakeStore(0)} onPlay={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByText(/używany jest domyślny/)).toBeInTheDocument();
    await userEvent.upload(screen.getByTestId('back-input'), new File(['b'], 'x.png', { type: 'image/png' }));
    await screen.findByAltText('Podgląd tyłu kart');
    await userEvent.click(screen.getByRole('button', { name: 'Usuń tył kart' }));
    await waitFor(() => expect(screen.queryByAltText('Podgląd tyłu kart')).toBeNull());
  });

  it('"use on all levels" defaults on and is remembered', async () => {
    render(<PhotosScreen store={fakeStore(0)} onPlay={vi.fn()} onBack={vi.fn()} />);
    const box = screen.getByRole('checkbox', { name: 'Użyj tego tyłu na wszystkich poziomach' });
    expect(box).toBeChecked();
    await userEvent.click(box);
    expect(loadPhotoPrefs().backAll).toBe(false);
  });

  it('first import with enough photos preselects the photo level once', async () => {
    render(<PhotosScreen store={fakeStore(0)} onPlay={vi.fn()} onBack={vi.fn()} />);
    expect(loadPhotoPrefs().lastIsPhotos).toBe(false);
    await userEvent.upload(screen.getByTestId('photo-input'), zipFile(cards(6)));
    await screen.findByText('Zdjęcia: 6');
    expect(loadPhotoPrefs()).toMatchObject({ lastIsPhotos: true, preselected: true });
  });
});

describe('password photos', () => {
  const bundle = async (pw: string) => encryptVault(zipSync({ ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`0${i + 1}.jpg`, new Uint8Array([i + 1])])), 'tyl.jpg': new Uint8Array([9]) }), pw);

  it('wrong password shows a message and adds nothing', async () => {
    const loadVault = async () => bundle('dummy-ok');
    render(<PhotosScreen store={fakeStore(0)} loadVault={loadVault} onPlay={vi.fn()} onBack={vi.fn()} />);
    await userEvent.type(screen.getByLabelText('Hasło'), 'zle');
    await userEvent.click(screen.getByRole('button', { name: 'Odblokuj' }));
    expect(await screen.findByText('Nieprawidłowe hasło.')).toBeInTheDocument();
    expect(screen.getByText('Zdjęcia: 0')).toBeInTheDocument();
  });

  it('right password imports cards and the back, preselects the photo level', async () => {
    const b = await bundle('dummy-ok');
    render(<PhotosScreen store={fakeStore(0)} loadVault={async () => b} onPlay={vi.fn()} onBack={vi.fn()} />);
    await userEvent.type(screen.getByLabelText('Hasło'), 'dummy-ok');
    await userEvent.click(screen.getByRole('button', { name: 'Odblokuj' }));
    await screen.findByText('Zdjęcia: 6', undefined, { timeout: 5000 });
    expect(screen.getByRole('status')).toHaveTextContent('Dodano 6 zdjęć i tył kart');
    expect(loadPhotoPrefs().lastIsPhotos).toBe(true);
  });

  it('missing bundle says unavailable', async () => {
    render(<PhotosScreen store={fakeStore(0)} loadVault={async () => null} onPlay={vi.fn()} onBack={vi.fn()} />);
    await userEvent.type(screen.getByLabelText('Hasło'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Odblokuj' }));
    expect(await screen.findByText(/nie są dostępne/)).toBeInTheDocument();
  });
});
