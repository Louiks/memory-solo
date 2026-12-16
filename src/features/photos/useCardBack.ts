import { useEffect, useState } from 'react';
import { loadPhotoPrefs } from './prefs';
import { createPhotoStore } from './store';

/** Object URL of the owner's card back, or null (none set, not wanted on this level, or no IndexedDB). */
export function useCardBack(photoLevel: boolean): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!photoLevel && !loadPhotoPrefs().backAll) return;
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
  }, [photoLevel]);
  return url;
}
