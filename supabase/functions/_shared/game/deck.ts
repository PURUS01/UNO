// Generated from src/game/deck.ts by scripts/sync-engine.mjs. Do not edit.
import { COLORS, type Card, type CardValue, type Settings } from './types.ts';

export type Rng = () => number;

const TWICE_PER_COLOR: CardValue[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', 'draw2'];

/** Cards dealt to each player at the start. Up to 15 keeps enough cards to draw from. */
export const MIN_START_CARDS = 2;
export const MAX_START_CARDS = 15;

/** Dealing animation timing, shared so the server can start the first turn after it. */
export const DEAL_STEP_MS = 90;
export const DEAL_FLY_MS = 380;
/** At most this many flying cards are drawn, however big the deal. */
export const DEAL_MAX_SPRITES = 48;

/** How many cards fly to each seat in the dealing animation. */
export function dealSpritesPerSeat(players: number, perSeat: number): number {
  return Math.max(1, Math.min(perSeat, Math.floor(DEAL_MAX_SPRITES / players)));
}

/** Length of the dealing animation, including the first card being turned over. */
export function dealAnimationMs(players: number, perSeat: number): number {
  const sprites = dealSpritesPerSeat(players, perSeat) * players;
  return (sprites - 1) * DEAL_STEP_MS + DEAL_FLY_MS + 500;
}

/** One deck for up to 6 players, two decks above that. */
export function decksFor(playerCount: number): number {
  return playerCount > 6 ? 2 : 1;
}

type DeckOptions = Pick<Settings, 'shuffleHands' | 'extras'>;

/** How many of each optional card one deck gets when turned on. */
const EXTRA_COUNTS = { skipAll: 1, discardAll: 1, blank: 2, wild6: 2, wild10: 1, swap: 2 } as const;

/**
 * 108 cards per deck, plus the optional cards turned on for the room: one Wild Shuffle
 * Hands, one Skip Everyone and one Discard All per color, two Blank Wild, two +6, one +10
 * and two Swap Hands per deck.
 */
export function buildDeck(decks: number, options: boolean | DeckOptions): Card[] {
  const opts: DeckOptions = typeof options === 'boolean' ? { shuffleHands: options } : options;
  const on = opts.extras ?? {};
  const cards: Card[] = [];
  let id = 0;
  for (let d = 0; d < decks; d++) {
    for (const color of COLORS) {
      cards.push({ id: id++, color, value: '0' });
      for (const value of TWICE_PER_COLOR) {
        cards.push({ id: id++, color, value }, { id: id++, color, value });
      }
    }
    for (let i = 0; i < 4; i++) {
      cards.push({ id: id++, color: 'wild', value: 'wild' }, { id: id++, color: 'wild', value: 'wild4' });
    }
    if (opts.shuffleHands) cards.push({ id: id++, color: 'wild', value: 'shuffle' });
    for (const value of ['skipAll', 'discardAll'] as const) {
      if (!on[value]) continue;
      for (const color of COLORS) {
        for (let i = 0; i < EXTRA_COUNTS[value]; i++) cards.push({ id: id++, color, value });
      }
    }
    for (const value of ['blank', 'wild6', 'wild10', 'swap'] as const) {
      if (!on[value]) continue;
      for (let i = 0; i < EXTRA_COUNTS[value]; i++) cards.push({ id: id++, color: 'wild', value });
    }
  }
  return cards;
}

/** Fisher–Yates, in place. Returns the same array. */
export function shuffle<T>(items: T[], rng: Rng): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
