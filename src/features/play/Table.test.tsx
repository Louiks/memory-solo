import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlayScreen } from './PlayScreen';
import { cardClassName } from './Table';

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
  it('flips (class change), shakes on mismatch and marks matches', async () => {
    const { container } = render(<PlayScreen />);
    const cards = () => [...container.querySelectorAll<HTMLButtonElement>('.card')];
    expect(cards()).toHaveLength(12);
    expect(cards().every((c) => c.classList.contains('card--down'))).toBe(true);
    expect(container.querySelector('.card__back')).not.toBeNull();

    await userEvent.click(cards()[0]!);
    expect(cards()[0]!.classList.contains('card--up')).toBe(true);
    expect(container.querySelector('.card--shake')).toBeNull();

    // Try the other cards until one of them is a mismatch (symbols differ) or a match.
    await userEvent.click(cards()[1]!);
    const [a, b] = [cards()[0]!, cards()[1]!];
    if (a.textContent === b.textContent) {
      expect(a.classList.contains('card--matched')).toBe(true);
    } else {
      expect(a.classList.contains('card--shake')).toBe(true);
      expect(b.classList.contains('card--shake')).toBe(true);
      expect(screen.getAllByRole('button', { name: 'Zakryta karta' })).toHaveLength(10);
    }
  });
});
