// Generated from src/game/deck.ts by scripts/sync-engine.mjs. Do not edit.
import { COLORS, type Card, type CardValue } from './types.ts';

export type Rng = () => number;

const TWICE_PER_COLOR: CardValue[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', 'draw2'];

/** Cards dealt to each player at the start. Up to 15 keeps enough cards to draw from. */
export const MIN_START_CARDS = 2;
export const MAX_START_CARDS = 15;

/** One deck for up to 6 players, two decks above that. */
export function decksFor(playerCount: number): number {
  return playerCount > 6 ? 2 : 1;
}

/** 108 cards per deck, plus one Wild Shuffle Hands per deck when enabled. */
export function buildDeck(decks: number, shuffleHands: boolean): Card[] {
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
    if (shuffleHands) cards.push({ id: id++, color: 'wild', value: 'shuffle' });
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
