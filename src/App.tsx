import { useState } from 'react';
import { MenuScreen } from './features/menu/MenuScreen';
import { PlayScreen } from './features/play/PlayScreen';
import type { DifficultyId } from './game/types';

export function App() {
  const [level, setLevel] = useState<DifficultyId | null>(null);
  if (level === null) return <MenuScreen onPlay={setLevel} />;
  return <PlayScreen key={level} initialDifficulty={level} onMenu={() => setLevel(null)} />;
}
