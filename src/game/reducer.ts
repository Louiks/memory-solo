import type { Card } from './types';

/** UI layer should dispatch `hideMismatch` after this delay once `pendingMismatch` is set. */
export const MISMATCH_DELAY_MS = 900;

export type CardStatus = 'down' | 'up' | 'matched';

export interface CardState extends Card {
  status: CardStatus;
}

export type GamePhase = 'idle' | 'playing' | 'won';

export interface GameState {
  cards: CardState[];
  moves: number;
  matchedPairs: number;
  totalPairs: number;
  phase: GamePhase;
  /** Timestamp (ms) of the first flip, null until then. */
  startedAt: number | null;
  /** Timestamp (ms) of the winning flip. */
  finishedAt: number | null;
  /** Ids of two face-up non-matching cards waiting to be hidden; board is locked meanwhile. */
  pendingMismatch: [number, number] | null;
}

export type GameAction =
  | { type: 'flip'; cardId: number; now: number }
  | { type: 'hideMismatch' }
  | { type: 'restart'; deck: Card[] };

export function initGame(deck: Card[]): GameState {
  return {
    cards: deck.map((c) => ({ ...c, status: 'down' })),
    moves: 0,
    matchedPairs: 0,
    totalPairs: deck.length / 2,
    phase: 'idle',
    startedAt: null,
    finishedAt: null,
    pendingMismatch: null,
  };
}

export function elapsedMs(state: GameState, now: number): number {
  if (state.startedAt === null) return 0;
  const end = state.finishedAt ?? now;
  return Math.max(0, end - state.startedAt);
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'restart':
      return initGame(action.deck);
    case 'hideMismatch': {
      if (!state.pendingMismatch) return state;
      const hide = new Set(state.pendingMismatch);
      return {
        ...state,
        pendingMismatch: null,
        cards: state.cards.map((c) => (hide.has(c.id) ? { ...c, status: 'down' } : c)),
      };
    }
    case 'flip': {
      if (state.phase === 'won' || state.pendingMismatch) return state;
      const card = state.cards.find((c) => c.id === action.cardId);
      if (!card || card.status !== 'down') return state;

      const startedAt = state.startedAt ?? action.now;
      const up = state.cards.filter((c) => c.status === 'up');
      const cards = state.cards.map((c) => (c.id === card.id ? { ...c, status: 'up' as const } : c));
      const base = { ...state, startedAt, phase: 'playing' as const, cards };

      const first = up[0];
      if (!first) return base;

      const moves = state.moves + 1;
      if (first.pairId !== card.pairId) {
        return { ...base, moves, pendingMismatch: [first.id, card.id] };
      }
      const matchedPairs = state.matchedPairs + 1;
      const won = matchedPairs === state.totalPairs;
      return {
        ...base,
        moves,
        matchedPairs,
        phase: won ? 'won' : 'playing',
        finishedAt: won ? action.now : null,
        cards: cards.map((c) => (c.pairId === card.pairId ? { ...c, status: 'matched' as const } : c)),
      };
    }
  }
}
