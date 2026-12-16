import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PhotosScreen } from './PhotosScreen';
import type { PhotoStore, StoredPhoto } from './store';

vi.mock('./image', () => ({
  squarePhoto: vi.fn(async () => ({ data: new ArrayBuffer(1), type: 'image/jpeg' })),
  decodeSheet: vi.fn(async () => document.createElement('canvas')),
  cutSheet: vi.fn(async (_s: unknown, r: number, c: number) => Array.from({ length: r * c }, () => ({ data: new ArrayBuffer(1), type: 'image/jpeg' }))),
  drawSheetPreview: vi.fn(),
}));

function fakeStore(n: number): PhotoStore {
  let items: StoredPhoto[] = Array.from({ length: n }, (_, i) => ({ id: i + 1, data: new ArrayBuffer(1), type: 'image/jpeg', createdAt: 0 }));
  let next = n + 1;
  return {
    list: async () => [...items],
    add: async (ps) => ps.map((p) => { items = [...items, { ...p, id: next, createdAt: 0 }]; return next++; }),
    remove: async (id) => { items = items.filter((p) => p.id !== id); },
    clear: async () => { items = []; },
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
