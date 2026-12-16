import { unzipSync } from 'fflate';

const TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
  avif: 'image/avif',
};

const ext = (name: string) => name.toLowerCase().split('.').pop() ?? '';
export const isZipName = (name: string): boolean => ext(name) === 'zip';
export const isImageName = (name: string): boolean => ext(name) in TYPES;

export interface ExtractedImage {
  name: string;
  type: string;
  data: ArrayBuffer;
}

/** Images inside a .zip (sorted by name; folders, hidden and __MACOSX entries ignored). Corrupt archive: []. */
export function extractImagesFromZip(bytes: Uint8Array): ExtractedImage[] {
  try {
    const files = unzipSync(bytes, {
      filter: (f) => isImageName(f.name) && !f.name.split('/').some((p) => p.startsWith('.') || p === '__MACOSX'),
    });
    return Object.keys(files)
      .sort()
      .map((name) => {
        const u8 = files[name]!;
        return { name, type: TYPES[ext(name)]!, data: u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer };
      });
  } catch {
    return [];
  }
}

/** File name (any folder) starts with "tyl" / "tył" / "back", any case: the owner's card back, not a card. */
export const isBackName = (name: string): boolean => /^(tyl|tył|back)/i.test(name.split('/').pop() ?? '');

/** Splits extracted images into the card back (first match; further back-named files are dropped) and card photos. */
export function splitBack(images: readonly ExtractedImage[]): { back: ExtractedImage | null; cards: ExtractedImage[] } {
  const backs = images.filter((i) => isBackName(i.name));
  return { back: backs[0] ?? null, cards: images.filter((i) => !isBackName(i.name)) };
}
