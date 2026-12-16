import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { photoLevelId } from '../../game/types';
import { texts } from '../../texts';
import { formatTime } from '../play/format';
import type { PhotoSpec } from '../play/useGame';
import { loadScores } from '../scores/scores';
import { loadMode, loadTally } from '../versus/versus';
import { squarePhoto } from './image';
import { SheetDialog } from './SheetDialog';
import { createPhotoStore, type NewPhoto, type PhotoStore, type StoredPhoto } from './store';
import { clampPairs, MIN_PAIRS, pairOptions } from './subset';
import { forgetAllPhotoUrls, forgetPhotoUrl, photoUrl } from './urls';
import { extractImagesFromZip, isImageName, isZipName } from './zip';

interface Props {
  onPlay: (spec: PhotoSpec) => void;
  onBack: () => void;
  /** Injected in tests. */
  store?: PhotoStore;
}

const isImage = (f: File) => f.type.startsWith('image/') || isImageName(f.name);

export function PhotosScreen({ onPlay, onBack, store: injected }: Props) {
  const store = useMemo(() => injected ?? createPhotoStore(), [injected]);
  const [photos, setPhotos] = useState<StoredPhoto[]>([]);
  const [choice, setChoice] = useState(12);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sheetFile, setSheetFile] = useState<File | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [scores] = useState(() => loadScores());
  const [tally] = useState(() => loadTally());
  const mode = loadMode();

  const refresh = useCallback(async () => setPhotos(await store.list()), [store]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial async load from IndexedDB
    refresh().catch(() => setMessage(texts.photos.storageError));
  }, [refresh]);

  const save = async (items: NewPhoto[], failed = 0) => {
    try {
      if (items.length > 0) await store.add(items);
      await refresh();
      setMessage(items.length === 0 ? texts.photos.nothingFound : failed ? `${texts.photos.imported(items.length)}. ${texts.photos.importFailed(failed)}` : texts.photos.imported(items.length));
    } catch {
      setMessage(texts.photos.storageError);
    }
  };

  const onFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    if (files.length === 1 && isImage(files[0]!) && !isZipName(files[0]!.name)) return setSheetFile(files[0]!);
    setBusy(true);
    setMessage(texts.photos.importing);
    const items: NewPhoto[] = [];
    let failed = 0;
    for (const f of files) {
      try {
        if (isZipName(f.name)) {
          const inner = extractImagesFromZip(new Uint8Array(await f.arrayBuffer()));
          if (inner.length === 0) failed++;
          for (const img of inner) {
            try {
              items.push(await squarePhoto(new Blob([img.data], { type: img.type })));
            } catch {
              failed++;
            }
          }
        } else if (isImage(f)) {
          items.push(await squarePhoto(f));
        } else failed++;
      } catch {
        failed++;
      }
    }
    await save(items, failed);
    setBusy(false);
  };

  const addSingle = async () => {
    const f = sheetFile;
    setSheetFile(null);
    if (!f) return;
    setBusy(true);
    try {
      await save([await squarePhoto(f)]);
    } catch {
      setMessage(texts.photos.importFailed(1));
    }
    setBusy(false);
  };

  const addCut = async (items: NewPhoto[]) => {
    setSheetFile(null);
    setBusy(true);
    await save(items);
    setBusy(false);
  };

  const remove = async (id: number) => {
    await store.remove(id);
    forgetPhotoUrl(id);
    await refresh();
  };

  const removeAll = async () => {
    if (!window.confirm(texts.photos.confirmDeleteAll)) return;
    await store.clear();
    forgetAllPhotoUrls();
    await refresh();
  };

  const options = pairOptions(photos.length);
  const pairs = clampPairs(choice, photos.length);
  const id = photoLevelId(pairs);
  const best = scores[id];
  const t = tally[id];
  const stat =
    mode === 'versus'
      ? t ? texts.versus.tally(t.win, t.loss, t.draw) : texts.versus.tallyEmpty
      : texts.menu.best(best?.moves, best?.timeMs !== undefined ? formatTime(best.timeMs) : undefined);

  return (
    <main className="photos">
      <header className="photos__head">
        <button type="button" className="hud__menu" onClick={onBack}>{texts.photos.back}</button>
        <h1 className="photos__title">{texts.photos.title}</h1>
        <span className="photos__count">{texts.photos.count(photos.length)}</span>
      </header>

      <input ref={input} type="file" accept="image/*,.zip" multiple hidden data-testid="photo-input" onChange={onFiles} />
      <button type="button" className="photos__btn photos__btn--main" disabled={busy} onClick={() => input.current?.click()}>{texts.photos.add}</button>
      {message && <p className="photos__msg" role="status">{message}</p>}

      {sheetFile && <SheetDialog file={sheetFile} onCut={addCut} onSingle={addSingle} onCancel={() => setSheetFile(null)} />}

      {photos.length === 0 ? (
        <p className="photos__empty">{texts.photos.empty}</p>
      ) : (
        <>
          <ul className="photos__grid">
            {photos.map((p, i) => (
              <li key={p.id} className="photos__item">
                <img src={photoUrl(p)} alt="" draggable={false} />
                <button type="button" className="photos__del" aria-label={texts.photos.deleteOne(i + 1)} onClick={() => remove(p.id)}>×</button>
              </li>
            ))}
          </ul>
          <button type="button" className="photos__btn" onClick={removeAll}>{texts.photos.deleteAll}</button>
        </>
      )}

      {options.length === 0 ? (
        photos.length > 0 && <p className="photos__empty">{texts.photos.needMore(MIN_PAIRS)}</p>
      ) : (
        <>
          <div role="radiogroup" aria-label={texts.photos.pairsLabel} className="photos__chips">
            {options.map((n) => (
              <button key={n} type="button" role="radio" aria-checked={n === pairs} className={`photos__chip${n === pairs ? ' photos__chip--active' : ''}`} onClick={() => setChoice(n)}>
                {texts.photos.pairsChip(n)}
              </button>
            ))}
          </div>
          <p className="photos__stat">{stat}</p>
          <button type="button" className="menu__play" onClick={() => onPlay({ pairs, photos: photos.map((p) => ({ id: p.id, url: photoUrl(p) })) })}>
            {texts.photos.play}
          </button>
        </>
      )}
    </main>
  );
}
