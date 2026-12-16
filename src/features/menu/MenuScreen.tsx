import { useRef, useState } from 'react';
import { DIFFICULTIES, type DifficultyId } from '../../game/types';
import { formatTime } from '../play/format';
import { loadLastDifficulty, loadScores, saveLastDifficulty } from '../scores/scores';
import { loadMode, loadTally, saveMode, type Mode } from '../versus/versus';
import { loadPhotoPrefs, savePhotoPrefs } from '../photos/prefs';
import { isUnlocked, unlockBundle } from '../photos/bundle';
import { createPhotoStore, type PhotoStore } from '../photos/store';
import { clampPairs } from '../photos/subset';
import { photoUrl } from '../photos/urls';
import { fetchVault } from '../photos/vault';
import type { PhotoSpec } from '../play/useGame';
import { texts } from '../../texts';

interface Props {
  onPlay: (difficulty: DifficultyId) => void;
  onPhotos?: () => void;
  /** Start the photo level straight from the menu ("Moje karty"). */
  onPlayPhotos?: (spec: PhotoSpec) => void;
  /** Injected in tests. */
  store?: PhotoStore;
  /** Injected in tests: loads the encrypted bundle (null: none on this site). */
  loadVault?: () => Promise<Uint8Array | null>;
}

export function MenuScreen({ onPlay, onPhotos, onPlayPhotos, store: injected, loadVault = fetchVault }: Props) {
  const [selected, setSelected] = useState<DifficultyId>(() => loadLastDifficulty());
  const [unlocked, setUnlocked] = useState(() => isUnlocked());
  const [photosSelected, setPhotosSelected] = useState(() => loadPhotoPrefs().lastIsPhotos && onPhotos !== undefined && isUnlocked());
  const [askPassword, setAskPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const storeRef = useRef<PhotoStore | null>(injected ?? null);
  const getStore = () => (storeRef.current ??= createPhotoStore());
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

  const chooseCards = () => {
    if (!unlocked) {
      setAskPassword(true);
      return;
    }
    setPhotosSelected(true);
    savePhotoPrefs({ lastIsPhotos: true });
  };

  const unlock = async () => {
    if (!password || busy) return;
    setBusy(true);
    setMessage(texts.photos.vaultUnlocking);
    const r = await unlockBundle(getStore(), password, loadVault);
    setBusy(false);
    if (r.ok) {
      setPassword('');
      setMessage('');
      setAskPassword(false);
      setUnlocked(true);
      setPhotosSelected(true);
      savePhotoPrefs({ lastIsPhotos: true });
    } else {
      setMessage(r.reason === 'wrong' ? texts.photos.vaultWrong : r.reason === 'unavailable' ? texts.photos.vaultUnavailable : texts.photos.storageError);
    }
  };

  const play = async () => {
    if (!photosSelected) return onPlay(selected);
    if (onPlayPhotos) {
      try {
        const all = await getStore().list();
        if (all.length >= 4) return onPlayPhotos({ pairs: clampPairs(12, all.length), photos: all.map((p) => ({ id: p.id, url: photoUrl(p) })) });
      } catch {
        /* fall through to the photos screen */
      }
    }
    onPhotos?.();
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
        {onPhotos && (
          <button type="button" role="radio" aria-checked={photosSelected} className={`level${photosSelected ? ' level--active' : ''}`} onClick={chooseCards}>
            <span className="level__name">{unlocked ? texts.photos.cards : texts.photos.cardsLocked}</span>
            <span className="level__pairs">{unlocked ? texts.photos.cardsHint : texts.photos.cardsLockedHint}</span>
          </button>
        )}
      </div>
      {onPhotos && askPassword && !unlocked && (
        <form className="menu__unlock" aria-label={texts.photos.vaultTitle} onSubmit={(e) => { e.preventDefault(); void unlock(); }}>
          <input type="password" className="photos__pw" autoComplete="off" autoFocus aria-label={texts.photos.vaultPassword} placeholder={texts.photos.vaultPassword} value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="submit" className="photos__btn" disabled={busy || !password}>{texts.photos.vaultUnlock}</button>
          {message && <p className="photos__msg" role="status">{message}</p>}
        </form>
      )}
      <button type="button" className="menu__play" onClick={() => void play()}>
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
