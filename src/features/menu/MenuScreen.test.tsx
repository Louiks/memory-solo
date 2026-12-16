import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MenuScreen } from './MenuScreen';
import { DIFFICULTY_KEY, SCORES_KEY } from '../scores/scores';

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
});
