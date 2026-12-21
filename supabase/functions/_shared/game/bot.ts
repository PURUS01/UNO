// Generated from src/game/bot.ts by scripts/sync-engine.mjs. Do not edit.
import type { Rng } from './deck.ts';
import { callLastCard, chooseColor, drawCard, facingDraw, pass, playableCards, playCard, takeCards, timeout } from './engine.ts';
import { nextSeat } from './seating.ts';
import { COLORS, type Card, type Color, type GameState } from './types.ts';

export type BotAction =
  | { type: 'play'; cardId: number; color?: Color; callLast: boolean; target?: number }
  | { type: 'draw' }
  | { type: 'take' }
  | { type: 'color'; color: Color }
  | { type: 'pass' };

/** Kept for older games; calling no longer matters since UNO is automatic. */
const CALL_LAST_CHANCE = 0.85;

function bestColor(hand: Card[], rng: Rng): Color {
  const counts: Record<Color, number> = { red: 0, yellow: 0, green: 0, blue: 0 };
  for (const c of hand) if (c.color !== 'wild') counts[c.color]++;
  const max = Math.max(...Object.values(counts));
  const options = COLORS.filter((c) => counts[c] === max);
  return options[Math.floor(rng() * options.length)];
}

export function botDecide(s: GameState, seat: number, rng: Rng = Math.random): BotAction {
  const hand = s.players[seat].hand;
  // After Wild Shuffle Hands: pick the color of the new hand.
  if (s.awaitingColor) return { type: 'color', color: bestColor(hand, rng) };
  const options = playableCards(s, seat);

  if (options.length === 0) {
    if (facingDraw(s)) return { type: 'take' };
    return s.phase === 'turn' ? { type: 'draw' } : { type: 'pass' };
  }

  const next = s.players[nextSeat(seat, s.dir, s.players.length)];
  const attack = next.hand.length <= 2;
  const colorCount = (color: Card['color']) => hand.filter((c) => c.color === color).length;

  let best = options[0];
  let bestScore = -Infinity;
  // Swap Hands is only worth it with someone who holds fewer cards.
  const others = s.players.map((p, i) => ({ i, n: p.hand.length })).filter((o) => o.i !== seat);
  const fewest = others.reduce((a, b) => (b.n < a.n ? b : a), others[0]);
  for (const card of options) {
    let score: number;
    if (card.value === 'wild4' || card.value === 'wild6' || card.value === 'wild10') score = attack ? 60 : 1;
    else if (card.value === 'swap') score = fewest && fewest.n < hand.length - 1 ? 55 : 0;
    else if (card.value === 'discardAll') score = 12 + colorCount(card.color) * 6;
    else if (card.value === 'skipAll') score = attack ? 45 : 12;
    else if (card.value === 'blank') score = 3;
    else if (card.value === 'wild') score = attack ? 8 : 3;
    else if (card.value === 'shuffle') score = hand.length > 6 ? 40 : 2;
    else if (/^\d$/.test(card.value)) score = 10 + Number(card.value) / 2;
    else score = attack ? 50 : 14;
    if (card.color !== 'wild') score += colorCount(card.color) * 2;
    score += rng() * 3;
    if (score > bestScore) {
      bestScore = score;
      best = card;
    }
  }

  const rest = hand.filter((c) => c.id !== best.id);
  return {
    type: 'play',
    cardId: best.id,
    // Shuffle Hands gets its color after the shuffle, from the new hand.
    color: best.color === 'wild' && best.value !== 'shuffle' ? bestColor(rest, rng) : undefined,
    callLast: hand.length === 2 && rng() < CALL_LAST_CHANCE,
    target: best.value === 'swap' ? fewest?.i : undefined,
  };
}

/** Decides and applies one bot action. After a draw the bot may need a second step. */
export function runBotStep(s: GameState, seat: number, rng: Rng = Math.random): GameState {
  const action = botDecide(s, seat, rng);
  let result;
  if (action.type === 'draw') result = drawCard(s, seat, rng);
  else if (action.type === 'take') result = takeCards(s, seat, rng);
  else if (action.type === 'pass') result = pass(s, seat);
  else if (action.type === 'color') result = chooseColor(s, seat, action.color);
  else {
    let current = s;
    if (action.callLast) {
      const called = callLastCard(current, seat);
      if (called.ok) current = called.state;
    }
    result = playCard(current, seat, action.cardId, action.color, rng, { target: action.target });
    // Keep the "Last card!" call visible: playCard starts a fresh event list.
    if (result.ok && current !== s) result.state.events.unshift({ type: 'lastCall', seat });
  }
  if (result.ok) return result.state;
  // Should not happen; never leave the game stuck.
  const fallback = timeout(s, seat, rng);
  return fallback.ok ? fallback.state : s;
}
