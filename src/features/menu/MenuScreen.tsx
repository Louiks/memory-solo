import { useEffect, useRef, useState } from 'react';
import { DIFFICULTIES, getDifficulty, photoLevelId, type DifficultyId } from '../../game/types';
import { formatTime } from '../play/format';
import { loadLastDifficulty, loadScores, saveLastDifficulty } from '../scores/scores';
import { loadMode, loadTally, saveMode, type Mode } from '../versus/versus';
import { loadPhotoPrefs, savePhotoPrefs, type CardSet } from '../photos/prefs';
import { isUnlocked, refreshBundle, unlockBundle, type LoadVault } from '../photos/bundle';
import { createPhotoStore, type PhotoStore } from '../photos/store';
import { MIN_PAIRS } from '../photos/subset';
import { photoUrl } from '../photos/urls';
import { fetchVault } from '../photos/vault';
import type { PhotoSpec } from '../play/useGame';
import { texts } from '../../texts';

interface Props {
  /** Start an emoji game. */
  onPlay: (difficulty: DifficultyId) => void;
  /** Start a game with the photo set. */
  onPlayPhotos?: (difficulty: DifficultyId, spec: PhotoSpec) => void;
  /** Injected in tests. */
  store?: PhotoStore;
  /** Injected in tests: loads the encrypted bundle (null: none on this site). */
  loadVault?: LoadVault;
}

export function MenuScreen({ onPlay, onPlayPhotos, store: injected, loadVault = fetchVault }: Props) {
  const [selected, setSelected] = useState<DifficultyId>(() => loadLastDifficulty());
  const [unlocked, setUnlocked] = useState(() => isUnlocked());
  const [cardSet, setCardSet] = useState<CardSet>(() => loadPhotoPrefs().cardSet);
  const [askPassword, setAskPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const storeRef = useRef<PhotoStore | null>(injected ?? null);
  const getStore = () => (storeRef.current ??= createPhotoStore());
  const [scores] = useState(() => loadScores());
  const [tally] = useState(() => loadTally());
  const [mode, setMode] = useState<Mode>(() => loadMode());

  // On start: a device that already has photos counts as unlocked; when photos.bin changed on the server, re-import it.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const store = getStore();
        if (!isUnlocked() && (await store.list()).length > 0) {
          savePhotoPrefs({ unlocked: true });
          if (alive) setUnlocked(true);
        }
        if (!isUnlocked()) return;
        const r = await refreshBundle(store, loadVault);
        if (alive && r === 'needs-password') {
          setMessage(texts.photos.vaultUpdate);
          setAskPassword(true);
        }
      } catch {
        /* no IndexedDB or offline: keep what is on the device */
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per menu visit
  }, []);

  const chooseMode = (m: Mode) => {
    setMode(m);
    saveMode(undefined, m);
  };

  const chooseSet = (s: CardSet) => {
    if (s === 'photos' && !unlocked) {
      setAskPassword(true);
      return;
    }
    setAskPassword(false);
    setMessage('');
    setCardSet(s);
    savePhotoPrefs({ cardSet: s });
  };

  const choose = (id: DifficultyId) => {
    setSelected(id);
    saveLastDifficulty(undefined, id);
  };

  const unlock = async () => {
    if (!password || busy) return;
    setBusy(true);
    setMessage(texts.photos.vaultUnlocking);
    const r = await unlockBundle(getStore(), password, loadVault);
    setBusy(false);
    if (r.ok) {
      const wasLocked = !unlocked;
      setPassword('');
      setMessage('');
      setAskPassword(false);
      setUnlocked(true);
      if (wasLocked || cardSet === 'photos') {
        setCardSet('photos');
        savePhotoPrefs({ cardSet: 'photos' });
      }
    } else {
      setMessage(r.reason === 'wrong' ? texts.photos.vaultWrong : r.reason === 'unavailable' ? texts.photos.vaultUnavailable : texts.photos.storageError);
    }
  };

  const play = async () => {
    if (cardSet === 'photos' && onPlayPhotos) {
      try {
        const all = await getStore().list();
        if (all.length >= MIN_PAIRS) {
          return onPlayPhotos(selected, {
            pairs: Math.min(getDifficulty(selected).pairs, all.length),
            photos: all.map((p) => ({ id: p.id, url: photoUrl(p) })),
          });
        }
      } catch {
        /* fall through to the emoji set */
      }
    }
    onPlay(selected);
  };

  const photosOn = cardSet === 'photos';
  return (
    <main className="menu">
      <h1 className="menu__title">{texts.menu.title}</h1>
      <p className="menu__subtitle">{texts.menu.subtitle}</p>
      <div role="group" aria-label={texts.mode.label} className="menu__modes">
        {(['solo', 'versus'] as const).map((m) => (
          <button key={m} type="button" aria-pressed={mode === m} className={`menu__mode${mode === m ? ' menu__mode--active' : ''}`} onClick={() => chooseMode(m)}>
            {texts.mode[m]}
          </button>
        ))}
      </div>
      <div role="group" aria-label={texts.cardSet.label} className="menu__modes">
        {(['emoji', 'photos'] as const).map((s) => (
          <button key={s} type="button" aria-pressed={cardSet === s} className={`menu__mode${cardSet === s ? ' menu__mode--active' : ''}`} onClick={() => chooseSet(s)}>
            {texts.cardSet[s]}
          </button>
        ))}
      </div>
      {askPassword && (
        <form className="menu__unlock" aria-label={texts.photos.vaultTitle} onSubmit={(e) => { e.preventDefault(); void unlock(); }}>
          <input type="password" className="photos__pw" autoComplete="off" autoFocus aria-label={texts.photos.vaultPassword} placeholder={texts.photos.vaultPassword} value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="submit" className="photos__btn" disabled={busy || !password}>{texts.photos.vaultUnlock}</button>
          {message && <p className="photos__msg" role="status">{message}</p>}
        </form>
      )}
      <div role="radiogroup" aria-label={texts.menu.pickLevel} className="menu__levels">
        {DIFFICULTIES.map((d) => {
          // Records and the versus tally are kept per card set: photo games use the zdjecia-<pairs> keys.
          const key = photosOn ? photoLevelId(d.pairs) : d.id;
          const best = scores[key];
          const t = tally[key];
          const active = d.id === selected;
          return (
            <button key={d.id} type="button" role="radio" aria-checked={active} className={`level${active ? ' level--active' : ''}`} onClick={() => choose(d.id)}>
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
      <button type="button" className="menu__play" onClick={() => void play()}>
        {texts.menu.play}
      </button>
    </main>
  );
}
