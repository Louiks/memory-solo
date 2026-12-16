import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { photoLevelId } from '../../game/types';
import { texts } from '../../texts';
import { formatTime } from '../play/format';
import type { PhotoSpec } from '../play/useGame';
import { loadScores } from '../scores/scores';
import { loadMode, loadTally } from '../versus/versus';
import { backPhoto, squarePhoto } from './image';
import { loadPhotoPrefs, preselectPhotosAfterImport, savePhotoPrefs } from './prefs';
import { SheetDialog } from './SheetDialog';
import { createPhotoStore, type NewPhoto, type PhotoStore, type StoredPhoto } from './store';
import { clampPairs, MIN_PAIRS, pairOptions } from './subset';
import { forgetAllPhotoUrls, forgetPhotoUrl, photoUrl } from './urls';
import { BadBundleError, decryptVault, fetchVault, WrongPasswordError } from './vault';
import { extractImagesFromZip, isImageName, isZipName, splitBack } from './zip';

interface Props {
  onPlay: (spec: PhotoSpec) => void;
  onBack: () => void;
  /** Injected in tests. */
  store?: PhotoStore;
  /** Injected in tests: loads the encrypted bundle (null: none on this site). */
  loadVault?: () => Promise<Uint8Array | null>;
}

const isImage = (f: File) => f.type.startsWith('image/') || isImageName(f.name);

export function PhotosScreen({ onPlay, onBack, store: injected, loadVault = fetchVault }: Props) {
  const store = useMemo(() => injected ?? createPhotoStore(), [injected]);
  const [photos, setPhotos] = useState<StoredPhoto[]>([]);
  const [choice, setChoice] = useState(12);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sheetFile, setSheetFile] = useState<File | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const backInput = useRef<HTMLInputElement>(null);
  const [back, setBack] = useState<NewPhoto | null>(null);
  const [password, setPassword] = useState('');
  const [backAll, setBackAll] = useState(() => loadPhotoPrefs().backAll);
  const [scores] = useState(() => loadScores());
  const [tally] = useState(() => loadTally());
  const mode = loadMode();

  const refresh = useCallback(async () => {
    setPhotos(await store.list());
    setBack(await store.getBack());
  }, [store]);
  const backUrl = useMemo(() => (back ? URL.createObjectURL(new Blob([back.data], { type: back.type })) : null), [back]);
  useEffect(() => () => { if (backUrl) URL.revokeObjectURL(backUrl); }, [backUrl]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial async load from IndexedDB
    refresh().catch(() => setMessage(texts.photos.storageError));
  }, [refresh]);

  const save = async (items: NewPhoto[], failed = 0, newBack: NewPhoto | null = null) => {
    try {
      if (items.length > 0) await store.add(items);
      if (newBack) await store.setBack(newBack);
      const all = await store.list();
      if (items.length > 0) preselectPhotosAfterImport(all.length, (n) => pairOptions(n).length > 0);
      await refresh();
      const ok = newBack ? texts.photos.importedWithBack(items.length) : texts.photos.imported(items.length);
      setMessage(items.length === 0 && !newBack ? texts.photos.nothingFound : failed ? `${ok}. ${texts.photos.importFailed(failed)}` : ok);
    } catch {
      setMessage(texts.photos.storageError);
    }
  };

  /** Zip bytes -> card photos plus the back (tyl* / back*); shared by the file import and the password bundle. */
  const readZip = async (bytes: Uint8Array) => {
    const { back: zipBack, cards } = splitBack(extractImagesFromZip(bytes));
    const items: NewPhoto[] = [];
    let back: NewPhoto | null = null;
    let failed = cards.length === 0 && !zipBack ? 1 : 0;
    if (zipBack) {
      try {
        back = await backPhoto(new Blob([zipBack.data], { type: zipBack.type }));
      } catch {
        failed++;
      }
    }
    for (const img of cards) {
      try {
        items.push(await squarePhoto(new Blob([img.data], { type: img.type })));
      } catch {
        failed++;
      }
    }
    return { items, back, failed };
  };

  const unlock = async () => {
    if (!password || busy) return;
    setBusy(true);
    setMessage(texts.photos.vaultUnlocking);
    try {
      const bundle = await loadVault();
      if (!bundle) {
        setMessage(texts.photos.vaultUnavailable);
      } else {
        const z = await readZip(await decryptVault(bundle, password));
        setPassword('');
        await save(z.items, z.failed, z.back);
      }
    } catch (e) {
      setMessage(e instanceof WrongPasswordError ? texts.photos.vaultWrong : e instanceof BadBundleError ? texts.photos.vaultUnavailable : texts.photos.storageError);
    }
    setBusy(false);
  };

  const onFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    if (files.length === 1 && isImage(files[0]!) && !isZipName(files[0]!.name)) return setSheetFile(files[0]!);
    setBusy(true);
    setMessage(texts.photos.importing);
    const items: NewPhoto[] = [];
    let newBack: NewPhoto | null = null;
    let failed = 0;
    for (const f of files) {
      try {
        if (isZipName(f.name)) {
          const z = await readZip(new Uint8Array(await f.arrayBuffer()));
          items.push(...z.items);
          newBack = z.back ?? newBack;
          failed += z.failed;
        } else if (isImage(f)) {
          items.push(await squarePhoto(f));
        } else failed++;
      } catch {
        failed++;
      }
    }
    await save(items, failed, newBack);
    setBusy(false);
  };

  const onBackFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    try {
      await store.setBack(await backPhoto(f));
      await refresh();
      setMessage(texts.photos.backSaved);
    } catch {
      setMessage(texts.photos.importFailed(1));
    }
    setBusy(false);
  };

  const removeBack = async () => {
    await store.removeBack();
    await refresh();
  };

  const toggleBackAll = (v: boolean) => {
    setBackAll(v);
    savePhotoPrefs({ backAll: v });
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

      <section className="photos__back" aria-label={texts.photos.backTitle}>
        <h2 className="photos__sub">{texts.photos.backTitle}</h2>
        <input ref={backInput} type="file" accept="image/*" hidden data-testid="back-input" onChange={onBackFile} />
        {backUrl ? <img className="photos__backimg" src={backUrl} alt={texts.photos.backPreview} /> : <p className="photos__empty">{texts.photos.backNone}</p>}
        <div className="photos__row">
          <button type="button" className="photos__btn" disabled={busy} onClick={() => backInput.current?.click()}>{back ? texts.photos.backChange : texts.photos.backAdd}</button>
          {back && <button type="button" className="photos__btn" onClick={removeBack}>{texts.photos.backRemove}</button>}
        </div>
        <label className="photos__check">
          <input type="checkbox" checked={backAll} onChange={(e) => toggleBackAll(e.target.checked)} /> {texts.photos.backUseAll}
        </label>
      </section>

      <section className="photos__back" aria-label={texts.photos.vaultTitle}>
        <h2 className="photos__sub">{texts.photos.vaultTitle}</h2>
        <form className="photos__row" onSubmit={(e) => { e.preventDefault(); void unlock(); }}>
          <input type="password" className="photos__pw" autoComplete="off" aria-label={texts.photos.vaultPassword} placeholder={texts.photos.vaultPassword} value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="submit" className="photos__btn" disabled={busy || !password}>{texts.photos.vaultUnlock}</button>
        </form>
      </section>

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
