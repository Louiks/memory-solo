import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SoundToggle } from './SoundToggle';
import { SOUND_KEY } from './settings';
import { setMuted } from './store';

afterEach(() => { setMuted(false); localStorage.clear(); });

it('toggles mute and persists it', async () => {
  render(<SoundToggle />);
  await userEvent.click(screen.getByRole('button', { name: 'Wyłącz dźwięk' }));
  expect(screen.getByRole('button', { name: 'Włącz dźwięk' })).toBeInTheDocument();
  expect(localStorage.getItem(SOUND_KEY)).toBe('{"muted":true}');
});
