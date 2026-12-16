import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlayScreen } from './PlayScreen';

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

describe('PlayScreen', () => {
  it('renders 12 face-down cards for the default level and flips one on tap', async () => {
    render(<PlayScreen />);
    const cards = screen.getAllByRole('button', { name: 'Zakryta karta' });
    expect(cards).toHaveLength(12);
    await userEvent.click(cards[0]!);
    expect(screen.getAllByRole('button', { name: 'Zakryta karta' })).toHaveLength(11);
    expect(screen.getByText(/Ruchy: 0/)).toBeInTheDocument();
  });
});
