import { botCertainSweep, rememberedCards } from '../../game/reducer';
import { useEffect, useState } from 'react';
import { photoLevelId, type DifficultyId } from '../../game/types';
import { loadScores, recordResult, saveScores } from '../scores/scores';
import { texts } from '../../texts';
import { formatTime } from './format';
import { loadTally, outcomeOf, recordOutcome, saveTally } from '../versus/versus';
import { SoundToggle } from '../sound/SoundToggle';
import { useGameSounds } from '../sound/store';
import { useCardBack } from '../photos/useCardBack';
import { GameMenu } from './GameMenu';
import { Table } from './Table';
import { useGame, type PhotoSpec } from './useGame';
import { WinOverlay } from './WinOverlay';

interface Props {
  initialDifficulty?: DifficultyId;
  /** Play against the computer. */
  initialVersus?: boolean;
  /** Photo level: cards are the player's photos. */
  photos?: PhotoSpec;
  onMenu?: () => void;
}

export function PlayScreen({ initialDifficulty, initialVersus = false, photos, onMenu }: Props = {}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { state, seed, difficulty, elapsed, flip, start, finishSweep, locked } = useGame(initialDifficulty, initialVersus, photos, menuOpen);
  const levelId = photos ? photoLevelId(photos.pairs) : difficulty;
  const backUrl = useCardBack(photos !== undefined);
  const [isRecord, setIsRecord] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync flag with game phase after persisting
    if (state.phase !== 'won') return setIsRecord(false);
    if (state.versus) {
      saveTally(undefined, recordOutcome(loadTally(), levelId, outcomeOf(state.pairs)));
      return setIsRecord(false);
    }
    const r = recordResult(loadScores(), levelId, { moves: state.moves, timeMs: Math.max(1, Math.round(elapsed)) });
    if (r.isRecord) saveScores(undefined, r.scores);
    setIsRecord(r.isRecord);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- record once when the game is won
  }, [state.phase]);

  const remembered = rememberedCards(state);
  useGameSounds(state);
  return (
    <main className="screen">
      <header className="hud">
        <span className="hud__level sr-only">{texts.difficulty[difficulty]}</span>
        {state.versus ? (
          <span className="hud__pill hud__pill--versus" data-turn={state.currentPlayer} role="status" aria-label={texts.versus.score(state.pairs[0], state.pairs[1])}>
            <span className={`hud__player hud__player--you${state.currentPlayer === 0 ? ' hud__player--active' : ''}`} aria-current={state.currentPlayer === 0 ? 'true' : undefined}>
              {texts.versus.you} {state.pairs[0]}
            </span>
            <span className="hud__sep" aria-hidden="true">:</span>
            <span className={`hud__player hud__player--bot${state.currentPlayer === 1 ? ' hud__player--active' : ''}`} aria-current={state.currentPlayer === 1 ? 'true' : undefined}>
              {state.pairs[1]} <span aria-hidden="true">{texts.versus.computerIcon}</span>
            </span>
          </span>
        ) : (
          <span className="hud__pill hud__pill--solo">{texts.hud.moves} {state.moves}</span>
        )}
        {state.versus && (
          <span key={`k${remembered}`} className={`hud__missed hud__known${remembered > 0 ? ' hud__missed--flash' : ''}`} role="status" aria-label={texts.hud.knownLabel(remembered)}>
            <span aria-hidden="true">{texts.hud.knownIcon} {remembered}</span>
          </span>
        )}
        <span key={state.missed} className={`hud__missed${state.missed > 0 ? ' hud__missed--flash' : ''}`} role="status" aria-label={texts.hud.missedLabel(state.missed)}>
          <span aria-hidden="true">{texts.hud.missedIcon} {state.missed}</span>
        </span>
        <span className="hud__stat" aria-label={`${texts.hud.time}: ${formatTime(elapsed)}`}><span aria-hidden="true">{formatTime(elapsed)}</span></span>
        <SoundToggle />
        <button type="button" className="hud__menu" aria-haspopup="dialog" onClick={() => setMenuOpen(true)}>{texts.gameMenu.open}</button>
      </header>
      <div className="playarea">
        <Table cards={state.cards} seed={seed} onFlip={flip} locked={locked} followFlips={locked} backUrl={backUrl} />
        {botCertainSweep(state) && (
          <button type="button" className="sweep" aria-label={texts.sweep.title} title={texts.sweep.title} onClick={finishSweep}>
            {texts.sweep.label}
          </button>
        )}
      </div>
      {menuOpen && state.phase !== 'won' && (
        <GameMenu
          onResume={() => setMenuOpen(false)}
          onRedeal={() => {
            start(difficulty);
            setMenuOpen(false);
          }}
          onMain={onMenu}
        />
      )}
      {state.phase === 'won' && (
        <WinOverlay
          moves={state.moves}
          time={formatTime(elapsed)}
          isRecord={isRecord}
          missed={state.missed}
          known={state.rememberedMax}
          versus={state.versus ? { outcome: outcomeOf(state.pairs), pairs: state.pairs } : undefined}
          onAgain={() => start(difficulty)}
          onMenu={onMenu ?? (() => start(difficulty))}
        />
      )}
    </main>
  );
}
