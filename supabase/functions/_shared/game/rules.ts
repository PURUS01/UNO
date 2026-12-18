// Generated from src/game/rules.ts by scripts/sync-engine.mjs. Do not edit.
import type { Card, CardValue, Color, Phase } from './types.ts';

export function isNumber(card: Card): boolean {
  return /^\d$/.test(card.value);
}

/** Wild draw cards: +4, and the optional +6 and +10. */
export function isWildDraw(value: CardValue): boolean {
  return value === 'wild4' || value === 'wild6' || value === 'wild10';
}

/**
 * Wild, Shuffle Hands, Blank Wild and Swap Hands always fit. Wild draw cards (+4, +6, +10)
 * only fit when the hand has no card of the current color. Everything else matches by
 * color or by number/symbol.
 */
export function canPlay(card: Card, hand: Card[], color: Color, top: Card): boolean {
  if (card.color === 'wild' && !isWildDraw(card.value)) return true;
  if (isWildDraw(card.value)) return !hand.some((c) => c.color === color);
  return card.color === color || card.value === top.value;
}

/**
 * Cards of the same kind can be put down together in one turn: the same number or symbol.
 * +2 and +4 count as one kind, so they can be combined and their draws add up.
 */
export function sameKind(a: Card['value'], b: Card['value']): boolean {
  const isDraw = (v: Card['value']) => drawPower(v) > 0;
  return a === b || (isDraw(a) && isDraw(b));
}

/** Skip, Reverse, +2, Wild, +4 and Shuffle Hands. Each player may put down only one per turn. */
export function isPowerCard(value: CardValue): boolean {
  return !/^\d$/.test(value);
}

const DRAW_POWER: Partial<Record<CardValue, number>> = { draw2: 2, wild4: 4, wild6: 6, wild10: 10 };

/** How many cards a draw card gives (+2, +4, +6, +10), or 0 for anything else. */
export function drawPower(value: CardValue): number {
  return DRAW_POWER[value] ?? 0;
}

/** Which draw cards may be stacked on waiting cards, e.g. "a +4 or bigger". */
export function stackHint(min: number): string {
  if (min >= 10) return 'a +10';
  if (min >= 6) return 'a +6 or +10';
  if (min >= 4) return 'a +4 or bigger';
  return 'a +2 or bigger';
}

/** What the table looks like when deciding whether a card can be put down. */
export type PlayContext = {
  color: Color;
  top: Card;
  phase: Phase;
  turnValue: CardValue | null;
  pendingDraw: number;
  pendingMin: number;
};

/**
 * Whether a card may be put down right now.
 * - Facing waiting +2/+4 cards: only a draw card of equal or bigger power (any color).
 * - Start of a turn or after drawing: normal matching.
 * - After the first card of a turn: only more of the same number (colors may change).
 *   Only one power card per turn, so nothing can be added after a power card.
 * Wild Draw Four normally needs no card of the current color, but not while stacking.
 */
export function canPutDown(card: Card, hand: Card[], ctx: PlayContext): boolean {
  const power = drawPower(card.value);
  if (ctx.phase === 'turn' && ctx.pendingDraw > 0) return power > 0 && power >= ctx.pendingMin;
  if (ctx.phase !== 'played') return canPlay(card, hand, ctx.color, ctx.top);
  if (ctx.turnValue === null || isPowerCard(ctx.turnValue) || !sameKind(card.value, ctx.turnValue)) return false;
  return !isWildDraw(card.value) || ctx.pendingDraw > 0 || canPlay(card, hand, ctx.color, ctx.top);
}

export function cardPoints(card: Card): number {
  if (isNumber(card)) return Number(card.value);
  if (card.value === 'shuffle') return 40;
  if (card.color === 'wild') return 50;
  return 20;
}

const LABELS: Partial<Record<Card['value'], string>> = {
  skip: '⊘',
  reverse: '⇄',
  draw2: '+2',
  wild: 'W',
  wild4: '+4',
  shuffle: '↻',
  skipAll: '⊘⊘',
  discardAll: 'ALL',
  blank: '?',
  wild6: '+6',
  wild10: '+10',
  swap: '⇆',
};

/** Text printed on the card face. */
export function cardLabel(card: Card): string {
  return LABELS[card.value] ?? card.value;
}

const NAMES: Partial<Record<Card['value'], string>> = {
  skip: 'Skip',
  reverse: 'Reverse',
  draw2: 'Draw Two',
  wild: 'Wild',
  wild4: 'Wild Draw Four',
  shuffle: 'Wild Shuffle Hands',
  skipAll: 'Skip Everyone',
  discardAll: 'Discard All',
  blank: 'Blank Wild',
  wild6: 'Wild Draw Six',
  wild10: 'Wild Draw Ten',
  swap: 'Wild Swap Hands',
};

export function cardName(card: Card): string {
  const name = NAMES[card.value] ?? card.value;
  if (card.color === 'wild') return name;
  return `${card.color[0].toUpperCase()}${card.color.slice(1)} ${name}`;
}
