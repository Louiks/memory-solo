import { texts } from '../../texts';
import type { Outcome } from '../versus/versus';

interface Props {
  moves: number;
  time: string;
  isRecord: boolean;
  /** Pairs the player missed (seen but not matched). */
  missed: number;
  /** Versus: most pairs the computer knew at once. */
  known?: number;
  /** Versus mode: result and pairs [you, computer]; solo when omitted. */
  versus?: { outcome: Outcome; pairs: [number, number] };
  onAgain: () => void;
  onMenu: () => void;
}

const TITLES: Record<Outcome, string> = { win: texts.versus.won, loss: texts.versus.lost, draw: texts.versus.draw };

export function WinOverlay({ moves, time, isRecord, missed, known, versus, onAgain, onMenu }: Props) {
  const title = versus ? TITLES[versus.outcome] : texts.win.title;
  return (
    <div className="win" role="dialog" aria-label={title}>
      <h2>{title}</h2>
      {!versus && isRecord && <p className="win__record">{texts.win.newRecord}</p>}
      <p>{versus ? texts.versus.summary(versus.pairs[0], versus.pairs[1]) : texts.win.summary(moves, time)}</p>
      <p className="win__missed">{texts.win.missed(missed)}</p>
      {versus && known !== undefined && <p className="win__known">{texts.win.known(known)}</p>}
      <div className="win__actions">
        <button type="button" className="win__primary" onClick={onAgain}>{texts.win.playAgain}</button>
        <button type="button" onClick={onMenu}>{texts.win.menu}</button>
      </div>
    </div>
  );
}
