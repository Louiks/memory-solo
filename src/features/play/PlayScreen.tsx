import { useEffect, useState } from 'react';
import type { DifficultyId } from '../../game/types';
import { loadScores, recordResult, saveScores } from '../scores/scores';
import { texts } from '../../texts';
import { formatTime } from './format';
import { SoundToggle } from '../sound/SoundToggle';
import { useGameSounds } from '../sound/store';
import { Table } from './Table';
import { useGame } from './useGame';
import { WinOverlay } from './WinOverlay';

interface Props {
  initialDifficulty?: DifficultyId;
  onMenu?: () => void;
}

export function PlayScreen({ initialDifficulty, onMenu }: Props = {}) {
  const { state, seed, difficulty, elapsed, flip, start } = useGame(initialDifficulty);
  const [isRecord, setIsRecord] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync flag with game phase after persisting
    if (state.phase !== 'won') return setIsRecord(false);
    const r = recordResult(loadScores(), difficulty, { moves: state.moves, timeMs: Math.max(1, Math.round(elapsed)) });
    if (r.isRecord) saveScores(undefined, r.scores);
    setIsRecord(r.isRecord);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- record once when the game is won
  }, [state.phase]);

  useGameSounds(state);
  return (
    <main className="screen">
      <header className="hud">
        {onMenu && <button type="button" className="hud__menu" onClick={onMenu}>{texts.menu.backToMenu}</button>}
        <span className="hud__level">{texts.difficulty[difficulty]}</span>
        <span className="hud__stat">{texts.hud.moves}: {state.moves}</span>
        <span className="hud__stat">{texts.hud.time}: {formatTime(elapsed)}</span>
        <SoundToggle />
        <button type="button" className="hud__new" aria-label={texts.newGame} title={texts.newGame} onClick={() => start(difficulty)}>↻</button>
      </header>
      <Table cards={state.cards} seed={seed} onFlip={flip} />
      {state.phase === 'won' && (
        <WinOverlay
          moves={state.moves}
          time={formatTime(elapsed)}
          isRecord={isRecord}
          onAgain={() => start(difficulty)}
          onMenu={onMenu ?? (() => start(difficulty))}
        />
      )}
    </main>
  );
}
