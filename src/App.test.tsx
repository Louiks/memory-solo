import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';

class RO {
  constructor(private cb: () => void) {}
  observe() { this.cb(); }
  disconnect() {}
  unobserve() {}
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('ResizeObserver', RO);
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 360 });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 560 });
});
afterEach(() => vi.unstubAllGlobals());

describe('App', () => {
  it('menu -> game with chosen level -> back to menu', async () => {
    render(<App />);
    await userEvent.click(screen.getByRole('radio', { name: /Średni/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Graj' }));
    expect(screen.getAllByRole('button', { name: 'Zakryta karta' })).toHaveLength(16);
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }));
    expect(screen.getByRole('radio', { name: /Średni/ })).toBeChecked();
  });
});
