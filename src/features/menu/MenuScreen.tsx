import { useState } from 'react';
import { DIFFICULTIES, type DifficultyId } from '../../game/types';
import { formatTime } from '../play/format';
import { loadLastDifficulty, loadScores, saveLastDifficulty } from '../scores/scores';
import { texts } from '../../texts';

interface Props {
  onPlay: (difficulty: DifficultyId) => void;
}

export function MenuScreen({ onPlay }: Props) {
  const [selected, setSelected] = useState<DifficultyId>(() => loadLastDifficulty());
  const [scores] = useState(() => loadScores());

  const choose = (id: DifficultyId) => {
    setSelected(id);
    saveLastDifficulty(undefined, id);
  };

  return (
    <main className="menu">
      <h1 className="menu__title">{texts.menu.title}</h1>
      <p className="menu__subtitle">{texts.menu.subtitle}</p>
      <div role="radiogroup" aria-label={texts.menu.pickLevel} className="menu__levels">
        {DIFFICULTIES.map((d) => {
          const best = scores[d.id];
          const active = d.id === selected;
          return (
            <button
              key={d.id}
              type="button"
              role="radio"
              aria-checked={active}
              className={`level${active ? ' level--active' : ''}`}
              onClick={() => choose(d.id)}
            >
              <span className="level__name">{texts.difficulty[d.id]}</span>
              <span className="level__pairs">{texts.menu.pairs(d.pairs)}</span>
              <span className="level__best">
                {texts.menu.best(best?.moves, best?.timeMs !== undefined ? formatTime(best.timeMs) : undefined)}
              </span>
            </button>
          );
        })}
      </div>
      <button type="button" className="menu__play" onClick={() => onPlay(selected)}>
        {texts.menu.play}
      </button>
    </main>
  );
}
