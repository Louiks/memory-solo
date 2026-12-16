import { centerCropSquare, fitWithin, splitGrid, type SquareRect } from './geometry';
import type { NewPhoto } from './store';

/** Browser-only image helpers (canvas); mocked in component tests. */
export const CARD_PX = 384;
const MAX_SHEET_PX = 4096;

const canvasOf = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

const toBlob = (c: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/jpeg', 0.85));

async function cropToPhoto(src: CanvasImageSource, rect: SquareRect): Promise<NewPhoto> {
  const out = fitWithin(rect.size, CARD_PX);
  const c = canvasOf(out, out);
  c.getContext('2d')!.drawImage(src, rect.x, rect.y, rect.size, rect.size, 0, 0, out, out);
  const blob = await toBlob(c);
  return { data: await blob.arrayBuffer(), type: 'image/jpeg' };
}

/** One image file -> centre-cropped square JPEG. */
export async function squarePhoto(file: Blob): Promise<NewPhoto> {
  const bmp = await createImageBitmap(file);
  try {
    return await cropToPhoto(bmp, centerCropSquare(bmp.width, bmp.height));
  } finally {
    bmp.close();
  }
}

/** Decodes a sheet (optionally rotated 90 degrees clockwise, downscaled to a sane size) onto a canvas. */
export async function decodeSheet(file: Blob, rotate90: boolean): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  try {
    const k = Math.min(1, MAX_SHEET_PX / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * k);
    const h = Math.round(bmp.height * k);
    const c = rotate90 ? canvasOf(h, w) : canvasOf(w, h);
    const ctx = c.getContext('2d')!;
    if (rotate90) {
      ctx.translate(h, 0);
      ctx.rotate(Math.PI / 2);
    }
    ctx.drawImage(bmp, 0, 0, w, h);
    return c;
  } finally {
    bmp.close();
  }
}

/** Cuts a decoded sheet into card photos. */
export function cutSheet(sheet: HTMLCanvasElement, rows: number, cols: number, trimPct: number): Promise<NewPhoto[]> {
  return Promise.all(splitGrid(sheet.width, sheet.height, rows, cols, trimPct).map((r) => cropToPhoto(sheet, r)));
}

/** Draws the sheet scaled into `target` with the cut lines (and trimmed cells) on top. */
export function drawSheetPreview(target: HTMLCanvasElement, sheet: HTMLCanvasElement, rows: number, cols: number, trimPct: number): void {
  const k = Math.min(1, 640 / sheet.width);
  target.width = Math.round(sheet.width * k);
  target.height = Math.round(sheet.height * k);
  const ctx = target.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(sheet, 0, 0, target.width, target.height);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffd54a';
  for (const r of splitGrid(sheet.width, sheet.height, rows, cols, trimPct)) {
    ctx.strokeRect(r.x * k, r.y * k, r.size * k, r.size * k);
  }
}

const BACK_MAX_PX = 640;

/** The owner's card back: keeps the aspect ratio, long side at most BACK_MAX_PX (CSS covers/crops it to the card). */
export async function backPhoto(file: Blob): Promise<NewPhoto> {
  const bmp = await createImageBitmap(file);
  try {
    const k = Math.min(1, BACK_MAX_PX / Math.max(bmp.width, bmp.height));
    const c = canvasOf(Math.max(1, Math.round(bmp.width * k)), Math.max(1, Math.round(bmp.height * k)));
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await toBlob(c);
    return { data: await blob.arrayBuffer(), type: 'image/jpeg' };
  } finally {
    bmp.close();
  }
}
