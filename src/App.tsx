import { useState } from 'react';
import { MenuScreen } from './features/menu/MenuScreen';
import { PlayScreen } from './features/play/PlayScreen';
import { loadMode } from './features/versus/versus';
import type { DifficultyId } from './game/types';

interface Session {
  level: DifficultyId;
  versus: boolean;
  /** Changes on every start so a fresh game is dealt. */
  key: number;
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  if (session === null) {
    return <MenuScreen onPlay={(level) => setSession({ level, versus: loadMode() === 'versus', key: Date.now() })} />;
  }
  return <PlayScreen key={session.key} initialDifficulty={session.level} initialVersus={session.versus} onMenu={() => setSession(null)} />;
}
