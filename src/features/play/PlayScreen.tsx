import { DIFFICULTIES, type DifficultyId } from '../../game/types';
import { texts } from '../../texts';
import { formatTime } from './format';
import { Table } from './Table';
import { useGame } from './useGame';

export function PlayScreen() {
  const { state, seed, difficulty, elapsed, flip, start } = useGame();
  return (
    <main className="screen">
      <header className="hud">
        <label className="hud__level">
          <span>{texts.difficulty.label}</span>
          <select value={difficulty} onChange={(e) => start(e.target.value as DifficultyId)}>
            {DIFFICULTIES.map((d) => (
              <option key={d.id} value={d.id}>
                {texts.difficulty[d.id]}
              </option>
            ))}
          </select>
        </label>
        <span className="hud__stat">{texts.hud.moves}: {state.moves}</span>
        <span className="hud__stat">{texts.hud.time}: {formatTime(elapsed)}</span>
        <button type="button" className="hud__new" onClick={() => start(difficulty)}>{texts.newGame}</button>
      </header>
      <Table cards={state.cards} seed={seed} onFlip={flip} />
      {state.phase === 'won' && (
        <div className="win" role="dialog" aria-label={texts.win.title}>
          <h2>{texts.win.title}</h2>
          <p>{texts.win.summary(state.moves, formatTime(elapsed))}</p>
          <button type="button" onClick={() => start(difficulty)}>{texts.win.playAgain}</button>
        </div>
      )}
    </main>
  );
}
