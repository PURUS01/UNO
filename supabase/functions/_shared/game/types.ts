// Generated from src/game/types.ts by scripts/sync-engine.mjs. Do not edit.
import type { Direction } from './seating.ts';

export const COLORS = ['red', 'yellow', 'green', 'blue'] as const;
export type Color = (typeof COLORS)[number];

export type CardValue =
  | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
  | 'skip' | 'reverse' | 'draw2'
  | 'wild' | 'wild4' | 'shuffle'
  // Optional cards, only in the deck when the host turns them on:
  | 'skipAll' | 'discardAll' | 'blank' | 'wild6' | 'wild10' | 'swap';

/** Optional cards the host can add to a room's deck (Shuffle Hands has its own setting). */
export const EXTRA_CARDS = ['skipAll', 'discardAll', 'blank', 'wild6', 'wild10', 'swap'] as const;
export type ExtraCard = (typeof EXTRA_CARDS)[number];

export type Card = {
  id: number;
  color: Color | 'wild';
  value: CardValue;
};

export type Player = {
  id: string;
  name: string;
  avatarColor: string;
  isBot: boolean;
  hand: Card[];
  score: number;
  /** No longer used for penalties: a player with one card is UNO automatically. */
  calledLast: boolean;
};

export type NewPlayer = Pick<Player, 'id' | 'name' | 'avatarColor' | 'isBot'>;

export type Settings = {
  startCards: number;
  /** No longer used: the first player to empty their hand wins. Kept for older saved games. */
  targetScore: number;
  /** Adds one Wild Shuffle Hands card per deck. */
  shuffleHands: boolean;
  /** Optional cards turned on for this room. Missing means off. */
  extras?: Partial<Record<ExtraCard, boolean>>;
  /** The host's own rule shown when a Blank Wild is played. */
  blankRule?: string;
};

/**
 * ready     the table is set but no cards are dealt yet; the host taps Deal cards
 * turn      waiting for the current player to play or draw
 * drawn     the current player drew a card; they may play a matching card or pass
 * played    the current player played a card; they may add more cards of the same kind,
 *           and the turn moves on when they pass or their time runs out
 * roundOver someone emptied their hand; waiting for the next round
 * gameOver  someone reached the target score
 */
export type Phase = 'ready' | 'turn' | 'drawn' | 'played' | 'roundOver' | 'gameOver';

/** stack = took the +2/+4 cards that were passed to them. */
export type DrawReason = 'turn' | 'draw2' | 'wild4' | 'penalty' | 'timeout' | 'stack';

export type GameEvent =
  | { type: 'roundStart'; round: number; seat: number }
  | { type: 'play'; seat: number; card: Card; color: Color }
  | { type: 'draw'; seat: number; count: number; reason: DrawReason }
  | { type: 'skip'; seat: number }
  /** A +2/+4 was put down; `total` cards are now waiting for the next player. */
  | { type: 'stack'; seat: number; total: number }
  /** Discard All: `count` more cards of `color` went down with it. */
  | { type: 'discardAll'; seat: number; count: number; color: Color }
  | { type: 'swapHands'; seat: number; target: number }
  /** Blank Wild played: everyone sees the host's rule. */
  | { type: 'blank'; seat: number; rule: string }
  | { type: 'reverse'; dir: Direction }
  | { type: 'shuffleHands' }
  /** The player who played Wild Shuffle Hands picked the color after seeing their new cards. */
  | { type: 'colorChosen'; seat: number; color: Color }
  /** The host shuffled the draw pile. */
  | { type: 'deckShuffled'; seat: number }
  | { type: 'lastCall'; seat: number }
  | { type: 'pass'; seat: number }
  | { type: 'roundOver'; seat: number; points: number };

export type GameState = {
  settings: Settings;
  players: Player[];
  /** Top of the pile is the last element. */
  drawPile: Card[];
  /** Top card is the last element. */
  discard: Card[];
  /** Color to match. Differs from the top card after a wild. */
  color: Color;
  turn: number;
  dir: Direction;
  phase: Phase;
  drawnCardId: number | null;
  /**
   * Wild Shuffle Hands was played without a color: the player picks one after the hands are
   * shuffled (chooseColor). Until then they cannot pass. Missing in older saved games.
   */
  awaitingColor?: boolean;
  /** Seats to move when the turn ends: 2 after a Skip (and Reverse with 2 players), and so on. */
  pendingSteps: number;
  /** Value of the first card played this turn; extra cards must be the same kind. */
  turnValue: CardValue | null;
  /**
   * +2/+4 cards waiting to be taken. They move to the next player when the turn ends; that
   * player takes them or stacks an equal or bigger draw card to pass the total on.
   */
  pendingDraw: number;
  /** Smallest draw card (2 or 4) allowed to stack on the waiting total. */
  pendingMin: number;
  round: number;
  /** Seat that started the current round. */
  starter: number;
  /** Increases every time the turn moves; drives the turn timer. */
  turnId: number;
  /** Increases on every action; lets the UI react to `events`. */
  eventId: number;
  /** What happened in the last action, for animations and messages. */
  events: GameEvent[];
  winner: number | null;
};

export type Result = { ok: true; state: GameState } | { ok: false; error: string };
