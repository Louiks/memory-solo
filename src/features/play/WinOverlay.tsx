import { texts } from '../../texts';

interface Props {
  moves: number;
  time: string;
  isRecord: boolean;
  onAgain: () => void;
  onMenu: () => void;
}

export function WinOverlay({ moves, time, isRecord, onAgain, onMenu }: Props) {
  return (
    <div className="win" role="dialog" aria-label={texts.win.title}>
      <h2>{texts.win.title}</h2>
      {isRecord && <p className="win__record">{texts.win.newRecord}</p>}
      <p>{texts.win.summary(moves, time)}</p>
      <div className="win__actions">
        <button type="button" className="win__primary" onClick={onAgain}>{texts.win.playAgain}</button>
        <button type="button" onClick={onMenu}>{texts.win.menu}</button>
      </div>
    </div>
  );
}
