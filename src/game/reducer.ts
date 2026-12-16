import type { Card } from './types';

/** UI layer should dispatch `hideMismatch` after this delay once `pendingMismatch` is set. */
export const MISMATCH_DELAY_MS = 900;

export type CardStatus = 'down' | 'up' | 'matched';

export interface CardState extends Card {
  status: CardStatus;
  /** Player who took the pair (set when matched). */
  owner?: Player;
}

/** 0 = human, 1 = computer (versus mode). */
export type Player = 0 | 1;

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
  /** True when playing against the computer. */
  versus: boolean;
  currentPlayer: Player;
  /** Pairs taken per player. */
  pairs: [number, number];
  /** Ids of every card that has ever been face up, in order of first reveal. */
  seen: number[];
  /** Human's missed pairs: a mismatch turn where the partner of the first or the second card was already seen and still on the table. */
  missed: number;
  /** Highest `rememberedCards` reached during the game (versus result). */
  rememberedMax: number;
}

export type GameAction =
  | { type: 'flip'; cardId: number; now: number }
  | { type: 'hideMismatch' }
  | { type: 'restart'; deck: Card[]; versus?: boolean };

export function initGame(deck: Card[], versus = false): GameState {
  return {
    cards: deck.map((c) => ({ ...c, status: 'down' })),
    moves: 0,
    matchedPairs: 0,
    totalPairs: deck.length / 2,
    phase: 'idle',
    startedAt: null,
    finishedAt: null,
    pendingMismatch: null,
    versus,
    currentPlayer: 0,
    pairs: [0, 0],
    seen: [],
    missed: 0,
    rememberedMax: 0,
  };
}

/**
 * True when a mismatched turn missed a sure pair: the partner of the first OR of the second card was already seen
 * (before this turn's flips) and is still unmatched. Counts at most once per turn.
 */
export function isMissedPair(seenBefore: readonly number[], cards: readonly CardState[], first: CardState, second: CardState): boolean {
  if (first.pairId === second.pairId) return false;
  const partnerSeen = (card: CardState) => {
    const partner = cards.find((c) => c.pairId === card.pairId && c.id !== card.id);
    return partner !== undefined && partner.status !== 'matched' && seenBefore.includes(partner.id);
  };
  return partnerSeen(first) || partnerSeen(second);
}

/** Unmatched cards that are in `seen`: how many cards the perfect-memory computer remembers. */
export function rememberedCards(state: Pick<GameState, 'cards' | 'seen'>): number {
  const seen = new Set(state.seen);
  return state.cards.filter((c) => c.status !== 'matched' && seen.has(c.id)).length;
}

export function elapsedMs(state: GameState, now: number): number {
  if (state.startedAt === null) return 0;
  const end = state.finishedAt ?? now;
  return Math.max(0, end - state.startedAt);
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  const next = step(state, action);
  if (next === state || next.seen === state.seen) return next;
  // A lone face-up card is mid-turn: if the second flip matches it, it leaves memory at once, so it must not set the max.
  if (next.cards.filter((c) => c.status === 'up').length === 1) return next;
  const remembered = rememberedCards(next);
  return remembered > next.rememberedMax ? { ...next, rememberedMax: remembered } : next;
}

function step(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'restart':
      return initGame(action.deck, action.versus ?? false);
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
      const seen = state.seen.includes(card.id) ? state.seen : [...state.seen, card.id];
      const base = { ...state, startedAt, phase: 'playing' as const, cards, seen };

      const first = up[0];
      if (!first) return base;

      const moves = state.moves + 1;
      if (first.pairId !== card.pairId) {
        const currentPlayer: Player = state.versus ? (state.currentPlayer === 0 ? 1 : 0) : state.currentPlayer;
        const missed = state.currentPlayer === 0 && isMissedPair(state.seen, state.cards, first, card) ? state.missed + 1 : state.missed;
        return { ...base, moves, missed, currentPlayer, pendingMismatch: [first.id, card.id] };
      }
      const matchedPairs = state.matchedPairs + 1;
      const won = matchedPairs === state.totalPairs;
      const pairs: [number, number] = [...state.pairs];
      pairs[state.currentPlayer] += 1;
      return {
        ...base,
        moves,
        matchedPairs,
        pairs,
        phase: won ? 'won' : 'playing',
        finishedAt: won ? action.now : null,
        cards: cards.map((c) => (c.pairId === card.pairId ? { ...c, status: 'matched' as const, owner: state.currentPlayer } : c)),
      };
    }
  }
}
