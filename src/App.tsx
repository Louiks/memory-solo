import { useState } from 'react';
import { MenuScreen } from './features/menu/MenuScreen';
import { PhotosScreen } from './features/photos/PhotosScreen';
import { PlayScreen } from './features/play/PlayScreen';
import type { PhotoSpec } from './features/play/useGame';
import { loadMode } from './features/versus/versus';
import type { DifficultyId } from './game/types';

type Session =
  | { kind: 'level'; level: DifficultyId; versus: boolean; key: number }
  | { kind: 'photos'; spec: PhotoSpec; versus: boolean; key: number };

/** Changes on every start so a fresh game is dealt. */
const nextKey = () => Date.now();

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [screen, setScreen] = useState<'menu' | 'photos'>('menu');
  if (session === null) {
    if (screen === 'photos') {
      return (
        <PhotosScreen
          onBack={() => setScreen('menu')}
          onPlay={(spec) => setSession({ kind: 'photos', spec, versus: loadMode() === 'versus', key: nextKey() })}
        />
      );
    }
    return (
      <MenuScreen
        onPlay={(level) => setSession({ kind: 'level', level, versus: loadMode() === 'versus', key: nextKey() })}
        onPhotos={() => setScreen('photos')}
        onPlayPhotos={(spec) => setSession({ kind: 'photos', spec, versus: loadMode() === 'versus', key: nextKey() })}
      />
    );
  }
  const toMenu = () => {
    setSession(null);
    setScreen('menu');
  };
  return session.kind === 'photos' ? (
    <PlayScreen key={session.key} photos={session.spec} initialVersus={session.versus} onMenu={() => { setSession(null); setScreen('photos'); }} />
  ) : (
    <PlayScreen key={session.key} initialDifficulty={session.level} initialVersus={session.versus} onMenu={toMenu} />
  );
}
