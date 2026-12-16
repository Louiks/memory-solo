import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MenuScreen } from './MenuScreen';
import { DIFFICULTY_KEY, SCORES_KEY } from '../scores/scores';
import { savePhotoPrefs } from '../photos/prefs';
import { MODE_KEY, TALLY_KEY } from '../versus/versus';

beforeEach(() => localStorage.clear());

describe('MenuScreen', () => {
  it('shows five levels, defaults to Łatwy and plays the selection', async () => {
    const onPlay = vi.fn();
    render(<MenuScreen onPlay={onPlay} />);
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByRole('radio', { name: /Łatwy/ })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: /Trudny/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Graj' }));
    expect(onPlay).toHaveBeenCalledWith('trudny');
    expect(localStorage.getItem(DIFFICULTY_KEY)).toBe('trudny');
  });
  it('restores last difficulty and shows best results', () => {
    localStorage.setItem(DIFFICULTY_KEY, 'mistrz');
    localStorage.setItem(SCORES_KEY, JSON.stringify({ v: 1, best: { mistrz: { moves: 31, timeMs: 95000 } } }));
    render(<MenuScreen onPlay={() => {}} />);
    const r = screen.getByRole('radio', { name: /Mistrz/ });
    expect(r).toBeChecked();
    expect(r).toHaveTextContent('31 ruchów · 1:35');
    expect(screen.getByRole('radio', { name: /Łatwy/ })).toHaveTextContent('Brak wyniku');
  });

  it('mode toggle defaults to Solo, is remembered and keeps the level buttons', async () => {
    const { unmount } = render(<MenuScreen onPlay={() => {}} />);
    expect(screen.getByRole('button', { name: 'Solo' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Z przeciwnikiem' }));
    expect(localStorage.getItem(MODE_KEY)).toBe('versus');
    unmount();
    render(<MenuScreen onPlay={() => {}} />);
    expect(screen.getByRole('button', { name: 'Z przeciwnikiem' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('radio')).toHaveLength(5);
  });

  it('versus mode shows the win/loss/draw tally instead of records', async () => {
    localStorage.setItem(MODE_KEY, 'versus');
    localStorage.setItem(SCORES_KEY, JSON.stringify({ v: 1, best: { latwy: { moves: 9, timeMs: 30000 } } }));
    localStorage.setItem(TALLY_KEY, JSON.stringify({ v: 1, tally: { latwy: { win: 3, loss: 2, draw: 1 } } }));
    render(<MenuScreen onPlay={() => {}} />);
    const easy = screen.getByRole('radio', { name: /Łatwy/ });
    expect(easy).toHaveTextContent('3W · 2P · 1R');
    expect(easy).not.toHaveTextContent('9 ruchów');
    expect(screen.getByRole('radio', { name: /Mistrz/ })).toHaveTextContent('Brak gier');
    await userEvent.click(screen.getByRole('button', { name: 'Solo' }));
    expect(easy).toHaveTextContent('9 ruchów');
  });

  it('preselects the photo level when the last choice is photos, Graj opens it; picking a level overrides', async () => {
    savePhotoPrefs({ lastIsPhotos: true, unlocked: true });
    const onPlay = vi.fn();
    const onPhotos = vi.fn();
    render(<MenuScreen onPlay={onPlay} onPhotos={onPhotos} />);
    expect(screen.getByRole('button', { name: 'Moje zdjęcia' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('radio', { name: /Łatwy/ })).not.toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Graj' }));
    expect(onPhotos).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('radio', { name: /Trudny/ }));
    expect(screen.getByRole('button', { name: 'Moje zdjęcia' })).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(screen.getByRole('button', { name: 'Graj' }));
    expect(onPlay).toHaveBeenCalledWith('trudny');
  });
});
