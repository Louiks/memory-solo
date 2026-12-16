import { useEffect, useState } from 'react';
import { createPhotoStore } from './store';

/** Object URL of the imported card back (tyl from the bundle) for the photo set; null for emoji cards (default Louiks back). */
export function useCardBack(photoSet: boolean): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!photoSet) return;
    let alive = true;
    let made: string | null = null;
    (async () => {
      try {
        const back = await createPhotoStore().getBack();
        if (!back || !alive) return;
        made = URL.createObjectURL(new Blob([back.data], { type: back.type }));
        setUrl(made);
      } catch {
        /* no IndexedDB / no back: default card back */
      }
    })();
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [photoSet]);
  return url;
}
