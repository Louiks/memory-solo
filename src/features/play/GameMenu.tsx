import { texts } from '../../texts';

interface Props {
  onResume: () => void;
  onRedeal: () => void;
  /** Absent when the screen has nowhere to go back to. */
  onMain?: () => void;
}

/** In-game menu overlay: the game (clock, computer) is paused while it is open. */
export function GameMenu({ onResume, onRedeal, onMain }: Props) {
  return (
    <div className="win gamemenu" role="dialog" aria-modal="true" aria-label={texts.gameMenu.title}>
      <div className="win__actions">
        <button type="button" className="win__primary" autoFocus onClick={onResume}>{texts.gameMenu.resume}</button>
        <button type="button" onClick={onRedeal}>{texts.gameMenu.redeal}</button>
        {onMain && <button type="button" onClick={onMain}>{texts.gameMenu.main}</button>}
      </div>
    </div>
  );
}
