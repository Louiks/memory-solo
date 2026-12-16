import { useState } from 'react';
import { DIFFICULTIES, type DifficultyId } from '../../game/types';
import { formatTime } from '../play/format';
import { loadLastDifficulty, loadScores, saveLastDifficulty } from '../scores/scores';
import { loadMode, loadTally, saveMode, type Mode } from '../versus/versus';
import { loadPhotoPrefs, savePhotoPrefs } from '../photos/prefs';
import { texts } from '../../texts';

interface Props {
  onPlay: (difficulty: DifficultyId) => void;
  onPhotos?: () => void;
}

export function MenuScreen({ onPlay, onPhotos }: Props) {
  const [selected, setSelected] = useState<DifficultyId>(() => loadLastDifficulty());
  const [photosSelected, setPhotosSelected] = useState(() => loadPhotoPrefs().lastIsPhotos && onPhotos !== undefined);
  const [scores] = useState(() => loadScores());
  const [tally] = useState(() => loadTally());
  const [mode, setMode] = useState<Mode>(() => loadMode());

  const chooseMode = (m: Mode) => {
    setMode(m);
    saveMode(undefined, m);
  };

  const choose = (id: DifficultyId) => {
    setSelected(id);
    setPhotosSelected(false);
    savePhotoPrefs({ lastIsPhotos: false });
    saveLastDifficulty(undefined, id);
  };

  return (
    <main className="menu">
      <h1 className="menu__title">{texts.menu.title}</h1>
      <p className="menu__subtitle">{texts.menu.subtitle}</p>
      <div role="group" aria-label={texts.mode.label} className="menu__modes">
        {(['solo', 'versus'] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            className={`menu__mode${mode === m ? ' menu__mode--active' : ''}`}
            onClick={() => chooseMode(m)}
          >
            {texts.mode[m]}
          </button>
        ))}
      </div>
      <div role="radiogroup" aria-label={texts.menu.pickLevel} className="menu__levels">
        {DIFFICULTIES.map((d) => {
          const best = scores[d.id];
          const t = tally[d.id];
          const active = !photosSelected && d.id === selected;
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
                {mode === 'versus'
                  ? t
                    ? texts.versus.tally(t.win, t.loss, t.draw)
                    : texts.versus.tallyEmpty
                  : texts.menu.best(best?.moves, best?.timeMs !== undefined ? formatTime(best.timeMs) : undefined)}
              </span>
            </button>
          );
        })}
      </div>
      <button type="button" className="menu__play" onClick={() => (photosSelected && onPhotos ? onPhotos() : onPlay(selected))}>
        {texts.menu.play}
      </button>
      {onPhotos && (
        <button type="button" className={`menu__photos${photosSelected ? ' menu__photos--active' : ''}`} aria-pressed={photosSelected} onClick={() => { savePhotoPrefs({ lastIsPhotos: true }); onPhotos(); }}>
          {texts.photos.menuButton}
        </button>
      )}
    </main>
  );
}
