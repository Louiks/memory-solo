import { useState } from 'react';
import { MenuScreen } from './features/menu/MenuScreen';
import { PlayScreen } from './features/play/PlayScreen';
import type { PhotoSpec } from './features/play/useGame';
import { loadMode } from './features/versus/versus';
import type { DifficultyId } from './game/types';

interface Session {
  level: DifficultyId;
  photos?: PhotoSpec;
  versus: boolean;
  key: number;
}

/** Changes on every start so a fresh game is dealt. */
const nextKey = () => Date.now();

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  if (session === null) {
    return (
      <MenuScreen
        onPlay={(level) => setSession({ level, versus: loadMode() === 'versus', key: nextKey() })}
        onPlayPhotos={(level, photos) => setSession({ level, photos, versus: loadMode() === 'versus', key: nextKey() })}
      />
    );
  }
  return <PlayScreen key={session.key} initialDifficulty={session.level} photos={session.photos} initialVersus={session.versus} onMenu={() => setSession(null)} />;
}
