import { useEffect, useRef, useState } from 'react';
import { texts } from '../../texts';
import { cutSheet, decodeSheet, drawSheetPreview } from './image';
import type { NewPhoto } from './store';

interface Props {
  file: File;
  onCut: (photos: NewPhoto[]) => void;
  onSingle: () => void;
  onCancel: () => void;
}

const clampInt = (v: string, max: number) => Math.min(max, Math.max(1, Math.floor(Number(v)) || 1));

/** One picture: add it as a single photo, or cut it as a sheet of rows x cols cards (live cut-line preview). */
export function SheetDialog({ file, onCut, onSingle, onCancel }: Props) {
  const [rows, setRows] = useState(6);
  const [cols, setCols] = useState(6);
  const [trim, setTrim] = useState(4);
  const [rotate, setRotate] = useState(false);
  const [sheet, setSheet] = useState<HTMLCanvasElement | null>(null);
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let alive = true;
    decodeSheet(file, rotate).then((c) => alive && setSheet(c), () => alive && setSheet(null));
    return () => {
      alive = false;
    };
  }, [file, rotate]);

  useEffect(() => {
    if (sheet && canvas.current) drawSheetPreview(canvas.current, sheet, rows, cols, trim);
  }, [sheet, rows, cols, trim]);

  const cut = async () => {
    if (!sheet) return;
    setBusy(true);
    onCut(await cutSheet(sheet, rows, cols, trim));
  };

  return (
    <div className="sheet" role="dialog" aria-label={texts.photos.sheetTitle}>
      <p className="sheet__title">{texts.photos.sheetTitle}</p>
      <canvas ref={canvas} className="sheet__preview" aria-label={texts.photos.sheetPreview} />
      <div className="sheet__fields">
        <label>{texts.photos.rows}<input type="number" min={1} max={20} inputMode="numeric" value={rows} onChange={(e) => setRows(clampInt(e.target.value, 20))} /></label>
        <label>{texts.photos.cols}<input type="number" min={1} max={20} inputMode="numeric" value={cols} onChange={(e) => setCols(clampInt(e.target.value, 20))} /></label>
        <label>{texts.photos.trim}<input type="number" min={0} max={40} inputMode="numeric" value={trim} onChange={(e) => setTrim(Math.min(40, Math.max(0, Number(e.target.value) || 0)))} /></label>
      </div>
      <button type="button" aria-pressed={rotate} className={`photos__chip${rotate ? ' photos__chip--active' : ''}`} onClick={() => setRotate((r) => !r)}>{texts.photos.rotate}</button>
      <div className="sheet__actions">
        <button type="button" className="photos__btn photos__btn--main" disabled={!sheet || busy} onClick={cut}>{texts.photos.sheetCut(rows * cols)}</button>
        <button type="button" className="photos__btn" disabled={busy} onClick={onSingle}>{texts.photos.asSingle}</button>
        <button type="button" className="photos__btn" disabled={busy} onClick={onCancel}>{texts.photos.cancel}</button>
      </div>
    </div>
  );
}
