import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlayScreen } from './PlayScreen';
import { cardClassName } from './Table';
import type { Card } from '../../game/types';

// Fixed deck: cards 2k and 2k+1 form pair k, so the outcome of every click is known.
vi.mock('../../game/deck', () => ({
  createDeck: (pairs: number): Card[] =>
    Array.from({ length: pairs * 2 }, (_, i) => ({ id: i, pairId: Math.floor(i / 2), symbol: `S${Math.floor(i / 2)}` })),
}));

class RO {
  constructor(private cb: () => void) {}
  observe() { this.cb(); }
  disconnect() {}
  unobserve() {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', RO);
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 360 });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 560 });
});
afterEach(() => vi.unstubAllGlobals());

describe('card classes', () => {
  it('maps status to classes and shakes only face-up cards of a mismatch', () => {
    expect(cardClassName('down', false)).toBe('card card--down');
    expect(cardClassName('up', false)).toBe('card card--up');
    expect(cardClassName('up', true)).toBe('card card--up card--shake');
    expect(cardClassName('matched', true)).toBe('card card--matched');
  });
});

describe('card visuals in the table', () => {
  const cards = () => [...document.querySelectorAll<HTMLButtonElement>('.card')];

  it('flips a card (class change) without shaking', async () => {
    render(<PlayScreen />);
    expect(cards()).toHaveLength(12);
    expect(cards().every((c) => c.classList.contains('card--down'))).toBe(true);
    expect(document.querySelector('.card__back')).not.toBeNull();

    await userEvent.click(cards()[0]!);
    expect(cards()[0]!.classList.contains('card--up')).toBe(true);
    expect(document.querySelector('.card--shake')).toBeNull();
  });

  it('marks a matching pair as matched', async () => {
    render(<PlayScreen />);
    await userEvent.click(cards()[0]!); // pair 0
    await userEvent.click(cards()[1]!); // pair 0
    expect(cards()[0]!.classList.contains('card--matched')).toBe(true);
    expect(cards()[1]!.classList.contains('card--matched')).toBe(true);
    expect(document.querySelectorAll('.card--matched .card__check')).toHaveLength(2);
    expect(document.querySelector('.card--shake')).toBeNull();
  });

  it('shakes both cards of a mismatch', async () => {
    render(<PlayScreen />);
    await userEvent.click(cards()[0]!); // pair 0
    await userEvent.click(cards()[2]!); // pair 1
    expect(cards()[0]!.classList.contains('card--shake')).toBe(true);
    expect(cards()[2]!.classList.contains('card--shake')).toBe(true);
    expect(screen.getAllByRole('button', { name: 'Zakryta karta' })).toHaveLength(10);
  });
});

describe('scrollable table', () => {
  it('keeps small levels on the screen and scrolls big decks with a hint at the bottom edge', () => {
    const { unmount } = render(<PlayScreen initialDifficulty="latwy" />);
    expect(parseFloat(document.querySelector<HTMLElement>('.table__field')!.style.height)).toBe(560);
    expect(document.querySelector('.table__more')).toBeNull();
    unmount();

    render(<PlayScreen initialDifficulty="ekspert" />);
    expect(parseFloat(document.querySelector<HTMLElement>('.table__field')!.style.height)).toBeGreaterThan(560);
    expect(document.querySelector('.table__more')).not.toBeNull();
    expect(document.querySelectorAll('.card')).toHaveLength(70);
  });
});
