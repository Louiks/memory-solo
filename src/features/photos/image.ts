import { centerCropSquare, fitWithin, type SquareRect } from './geometry';
import type { NewPhoto } from './store';

/** Browser-only image helpers (canvas); mocked in component tests. */
export const CARD_PX = 384;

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
