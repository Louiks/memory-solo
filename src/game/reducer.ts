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
  | { type: 'restart'; deck: Card[]; versus?: boolean }
  /** Versus: the computer cannot fail any more; award it the rest of the board at once. No-op unless `botCertainSweep`. */
  | { type: 'finishBotSweep'; now: number };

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
 * True when a human mismatched turn missed a sure pair. `seenBefore` is the seen state from before this turn's flips.
 * Counts at most once per turn, when either:
 * (a) the first card's partner was seen before and is still unmatched, or
 * (b) the second card itself was seen before AND its partner was seen before (both unmatched): a fully known pair.
 * A new second card whose partner is known is bad luck, not a mistake.
 */
export function isMissedPair(seenBefore: readonly number[], cards: readonly CardState[], first: CardState, second: CardState): boolean {
  if (first.pairId === second.pairId) return false;
  const partnerSeen = (card: CardState) => {
    const partner = cards.find((c) => c.pairId === card.pairId && c.id !== card.id);
    return partner !== undefined && partner.status !== 'matched' && seenBefore.includes(partner.id);
  };
  return partnerSeen(first) || (seenBefore.includes(second.id) && partnerSeen(second));
}

/** Unmatched cards that are in `seen`: how many cards the perfect-memory computer remembers. */
export function rememberedCards(state: Pick<GameState, 'cards' | 'seen'>): number {
  const seen = new Set(state.seen);
  return state.cards.filter((c) => c.status !== 'matched' && seen.has(c.id)).length;
}

/**
 * True only when the computer is certain to take every remaining pair without a single mismatch.
 * Its memory is perfect (`seen` never forgets) and `chooseBotFlip` is deterministic apart from tie-breaks between
 * unknown cards, so this holds exactly when: versus, bot's turn (also while a human mismatch is still pending),
 * game not over, and every unmatched pair has at least one seen card. A pair with both cards seen is taken directly;
 * a pair with one seen card is matched whenever the bot flips its unseen card (its partner is then known).
 * Mid-turn: a lone face-up card is itself seen, so it must not vouch for its own pair; its partner has to be seen.
 */
export function botCertainSweep(state: GameState): boolean {
  if (!state.versus || state.currentPlayer !== 1 || state.phase === 'won') return false;
  const left = state.cards.filter((c) => c.status !== 'matched');
  if (left.length === 0) return false;
  const seen = new Set(state.seen);
  const lone = state.pendingMismatch ? undefined : left.find((c) => c.status === 'up');
  const pairIds = new Set(left.map((c) => c.pairId));
  for (const pairId of pairIds) {
    const cards = left.filter((c) => c.pairId === pairId);
    if (!cards.some((c) => seen.has(c.id))) return false;
    if (lone && lone.pairId === pairId && !cards.some((c) => c.id !== lone.id && seen.has(c.id))) return false;
  }
  return true;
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
    case 'finishBotSweep': {
      if (!botCertainSweep(state)) return state;
      const rest = state.totalPairs - state.matchedPairs;
      return {
        ...state,
        cards: state.cards.map((c) => (c.status === 'matched' ? c : { ...c, status: 'matched' as const, owner: 1 as const })),
        seen: state.cards.map((c) => c.id),
        matchedPairs: state.totalPairs,
        pairs: [state.pairs[0], state.pairs[1] + rest],
        // the computer needs one move per pair; a lone face-up card means its first flip is already made
        moves: state.moves + rest,
        pendingMismatch: null,
        phase: 'won',
        finishedAt: action.now,
        startedAt: state.startedAt ?? action.now,
      };
    }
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
