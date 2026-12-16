import { texts } from '../../texts';
import { setMuted, useMuted } from './store';

export function SoundToggle() {
  const muted = useMuted();
  return (
    <button type="button" className="hud__sound" aria-pressed={!muted} aria-label={muted ? texts.sound.turnOn : texts.sound.turnOff} onClick={() => setMuted(!muted)}>
      <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
    </button>
  );
}
