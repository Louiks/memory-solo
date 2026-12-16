import type { StoredPhoto } from './store';

const cache = new Map<number, string>();

/** One object URL per stored photo, created lazily and reused across screens. */
export function photoUrl(photo: StoredPhoto): string {
  let url = cache.get(photo.id);
  if (!url) {
    url = URL.createObjectURL(new Blob([photo.data], { type: photo.type }));
    cache.set(photo.id, url);
  }
  return url;
}

export function forgetPhotoUrl(id: number): void {
  const url = cache.get(id);
  if (url) URL.revokeObjectURL(url);
  cache.delete(id);
}

export function forgetAllPhotoUrls(): void {
  for (const id of [...cache.keys()]) forgetPhotoUrl(id);
}
