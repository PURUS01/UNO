// Generated from src/game/engine.ts by scripts/sync-engine.mjs. Do not edit.
/**
 * The game engine. Every action takes a state and returns a new one; the input is never
 * changed. No React or device code here, so the same file can run on a server later.
 */
import { buildDeck, decksFor, shuffle, type Rng } from './deck.ts';
import { canPutDown, cardPoints, drawPower, isNumber, isPowerCard, stackHint, type PlayContext } from './rules.ts';
import { nextSeat } from './seating.ts';
import type { Card, Color, GameEvent, GameState, NewPlayer, Result, Settings } from './types.ts';

export const DEFAULT_SETTINGS: Settings = { startCards: 7, targetScore: 500, shuffleHands: false };

const clone = (s: GameState): GameState => JSON.parse(JSON.stringify(s));
const fail = (error: string): Result => ({ ok: false, error });

/** The round is being played (someone has the turn). */
export function isLive(s: GameState): boolean {
  return s.phase === 'turn' || s.phase === 'drawn' || s.phase === 'played';
}

export function topCard(s: GameState): Card {
  return s.discard[s.discard.length - 1];
}

/**
 * Cards the player may put down now. After drawing, any matching card works (not only the
 * drawn one). After playing, only more cards of the same kind as the first one.
 */
export function playableCards(s: GameState, seat: number): Card[] {
  if (s.turn !== seat || !isLive(s)) return [];
  const hand = s.players[seat].hand;
  return hand.filter((c) => allowed(s, c, hand));
}

export function playContext(s: GameState): PlayContext {
  return {
    color: s.color,
    top: topCard(s),
    phase: s.phase,
    turnValue: s.turnValue ?? null,
    pendingDraw: s.pendingDraw ?? 0,
    pendingMin: s.pendingMin ?? 0,
  };
}

/** The current player must take waiting +2/+4 cards or stack another draw card. */
export function facingDraw(s: GameState): boolean {
  return s.phase === 'turn' && (s.pendingDraw ?? 0) > 0;
}

/** Whether a card from this hand may be put down right now. */
function allowed(s: GameState, card: Card, hand: Card[]): boolean {
  return canPutDown(card, hand, playContext(s));
}

function clearPending(s: GameState) {
  s.pendingDraw = 0;
  s.pendingMin = 0;
}

/* ---------- internal helpers (mutate the clone) ---------- */

function emit(s: GameState, ...events: GameEvent[]) {
  s.events.push(...events);
}

/** Draws from the pile, reshuffling the discard pile (except its top card) when empty. */
function take(s: GameState, seat: number, count: number, rng: Rng): Card[] {
  const got: Card[] = [];
  for (let i = 0; i < count; i++) {
    if (s.drawPile.length === 0 && s.discard.length > 1) {
      const top = s.discard.pop()!;
      s.drawPile = shuffle(s.discard, rng);
      s.discard = [top];
    }
    const card = s.drawPile.pop();
    if (!card) break;
    s.players[seat].hand.push(card);
    got.push(card);
  }
  s.players[seat].calledLast = false;
  return got;
}

function advance(s: GameState, steps: number) {
  s.awaitingColor = false;
  s.turn = nextSeat(s.turn, s.dir, s.players.length, steps);
  s.phase = 'turn';
  s.drawnCardId = null;
  s.pendingSteps = 1;
  s.turnValue = null;
  s.turnId++;
}

/** The first player with no cards left wins, and the game ends. */
function endRound(s: GameState, seat: number, rng: Rng) {
  // A winning +2/+4 still makes the next player take the cards (shown in the final hands).
  if ((s.pendingDraw ?? 0) > 0) {
    const target = nextSeat(seat, s.dir, s.players.length);
    const got = take(s, target, s.pendingDraw, rng);
    emit(s, { type: 'draw', seat: target, count: got.length, reason: 'stack' });
    clearPending(s);
  }
  let points = 0;
  s.players.forEach((p, i) => {
    if (i !== seat) for (const c of p.hand) points += cardPoints(c);
  });
  const winner = s.players[seat];
  winner.score += points;
  s.winner = seat;
  s.phase = 'gameOver';
  s.drawnCardId = null;
  s.turnId++;
  emit(s, { type: 'roundOver', seat, points });
}

/** keepPile: deal from the deck already on the table (as the host shuffled it). */
function dealRound(s: GameState, starter: number, rng: Rng, keepPile = false) {
  const n = s.players.length;
  s.round++;
  s.starter = starter;
  if (!keepPile || s.drawPile.length === 0) s.drawPile = shuffle(buildDeck(decksFor(n), s.settings), rng);
  s.discard = [];
  for (const p of s.players) {
    p.hand = [];
    p.calledLast = false;
  }
  for (let i = 0; i < s.settings.startCards; i++) {
    for (const p of s.players) p.hand.push(s.drawPile.pop()!);
  }
  // The first discard must be a number card.
  let idx = s.drawPile.length - 1;
  while (idx >= 0 && !isNumber(s.drawPile[idx])) idx--;
  const [first] = s.drawPile.splice(idx, 1);
  s.discard.push(first);
  s.color = first.color as Color;
  s.turn = starter;
  s.dir = 1;
  s.phase = 'turn';
  s.drawnCardId = null;
  s.pendingSteps = 1;
  s.turnValue = null;
  s.awaitingColor = false;
  clearPending(s);
  s.winner = null;
  s.turnId++;
  emit(s, { type: 'roundStart', round: s.round, seat: starter });
}

function begin(state: GameState): GameState {
  const s = clone(state);
  s.events = [];
  s.eventId++;
  return s;
}

function checkTurn(s: GameState, seat: number): string | null {
  if (s.phase === 'ready') return 'The cards have not been dealt yet.';
  if (!isLive(s)) return 'The round is over.';
  if (s.turn !== seat) return 'It is not your turn.';
  return null;
}

/* ---------- public actions ---------- */

/** A new game, dealt straight away. */
export function createGame(players: NewPlayer[], settings: Settings = DEFAULT_SETTINGS, rng: Rng = Math.random): GameState {
  const s = createTable(players, settings, rng);
  dealRound(s, Math.floor(rng() * players.length), rng);
  return s;
}

/**
 * A new game with the table set but no cards dealt: a full, shuffled deck waits in the
 * middle until the host deals (see dealCards).
 */
export function createTable(players: NewPlayer[], settings: Settings = DEFAULT_SETTINGS, rng: Rng = Math.random): GameState {
  const s: GameState = {
    settings,
    players: players.map((p) => ({ ...p, hand: [], score: 0, calledLast: false })),
    drawPile: [],
    discard: [],
    color: 'red',
    turn: 0,
    dir: 1,
    phase: 'turn',
    drawnCardId: null,
    pendingSteps: 1,
    turnValue: null,
    pendingDraw: 0,
    pendingMin: 0,
    round: 0,
    starter: 0,
    turnId: 0,
    eventId: 0,
    events: [],
    winner: null,
  };
  s.phase = 'ready';
  s.drawPile = shuffle(buildDeck(decksFor(players.length), settings), rng);
  return s;
}

/** Deal the cards: everyone gets their hand, the first card is turned over, play starts. */
export function dealCards(state: GameState, rng: Rng = Math.random): Result {
  if (state.phase !== 'ready') return fail('The cards are already dealt.');
  const s = begin(state);
  dealRound(s, Math.floor(rng() * s.players.length), rng, true);
  return { ok: true, state: s };
}

/**
 * Shuffle the draw pile (the host's button). Allowed before the deal and during play;
 * hands, the face-up card and the turn stay as they are. `seat` is who shuffled.
 */
export function shuffleDeck(state: GameState, seat: number, rng: Rng = Math.random): Result {
  if (state.phase !== 'ready' && !isLive(state)) return fail('The game is over.');
  if (state.drawPile.length < 2) return fail('There are not enough cards in the deck to shuffle.');
  const s = begin(state);
  s.drawPile = shuffle(s.drawPile, rng);
  emit(s, { type: 'deckShuffled', seat });
  return { ok: true, state: s };
}

type PlayOptions = {
  /**
   * Part of a selection played together (not its last card): the UNO announcement waits
   * until the whole selection is down.
   */
  more?: boolean;
  /** Wild Swap Hands: the seat to swap hands with. */
  target?: number;
};

export function playCard(
  state: GameState,
  seat: number,
  cardId: number,
  chosenColor?: Color,
  rng: Rng = Math.random,
  opts: PlayOptions = {},
): Result {
  const err = checkTurn(state, seat);
  if (err) return fail(err);
  const player = state.players[seat];
  const card = player.hand.find((c) => c.id === cardId);
  if (!card) return fail('That card is not in your hand.');
  if (!allowed(state, card, player.hand)) {
    if (facingDraw(state)) {
      return fail(`Take the ${state.pendingDraw} cards, or play ${stackHint(state.pendingMin ?? 0)} to pass them on.`);
    }
    if (state.phase === 'played') {
      if (state.turnValue && isPowerCard(state.turnValue)) {
        return fail('Only one power card per turn. Tap Pass to end your turn.');
      }
      return fail('You can only add cards with the same number. Tap Pass to end your turn.');
    }
    return fail('That card does not match.');
  }
  // Wild Shuffle Hands may come without a color: it is chosen after seeing the new cards.
  const colorLater = card.value === 'shuffle' && !chosenColor;
  if (card.color === 'wild' && !chosenColor && !colorLater) return fail('Choose a color.');
  if (card.value === 'swap') {
    const t = opts.target;
    if (t === undefined || !Number.isInteger(t) || t === seat || t < 0 || t >= state.players.length) {
      return fail('Choose a player to swap hands with.');
    }
  }

  const s = begin(state);
  const n = s.players.length;
  const p = s.players[seat];
  p.hand = p.hand.filter((c) => c.id !== cardId);
  s.discard.push(card);
  if (!colorLater) s.color = card.color === 'wild' ? chosenColor! : card.color;
  emit(s, { type: 'play', seat, card, color: s.color });

  if (!opts.more) p.calledLast = false;
  /** Shuffle Hands and Swap Hands move cards between players. */
  let handsMoved = false;

  // Several cards can be put down in one turn, so their effects build up.
  const firstCard = state.phase !== 'played';
  if (firstCard) s.turnValue = card.value;
  let steps = firstCard ? 1 : (s.pendingSteps ?? 1);
  /** Skips one more player; at most everyone else, so the turn can come back to you. */
  const skipOneMore = () => {
    if (steps >= n) return;
    steps++;
    emit(s, { type: 'skip', seat: nextSeat(seat, s.dir, n, steps - 1) });
  };
  switch (card.value) {
    case 'skip':
      skipOneMore();
      break;
    case 'skipAll':
      // Everyone else is skipped: after Pass the turn comes back to this player.
      while (steps < n) skipOneMore();
      break;
    case 'discardAll': {
      // Every other card of this color goes down too, under the Discard All card.
      const same = p.hand.filter((c) => c.color === card.color);
      if (same.length > 0) {
        p.hand = p.hand.filter((c) => c.color !== card.color);
        s.discard.splice(s.discard.length - 1, 0, ...same);
      }
      emit(s, { type: 'discardAll', seat, count: same.length, color: card.color as Color });
      break;
    }
    case 'blank':
      emit(s, { type: 'blank', seat, rule: s.settings.blankRule ?? '' });
      break;
    case 'swap': {
      const target = opts.target!;
      const mine = p.hand;
      p.hand = s.players[target].hand;
      s.players[target].hand = mine;
      handsMoved = true;
      emit(s, { type: 'swapHands', seat, target });
      break;
    }
    case 'reverse':
      s.dir = s.dir === 1 ? -1 : 1;
      emit(s, { type: 'reverse', dir: s.dir });
      // With 2 players Reverse works like Skip.
      if (n === 2) skipOneMore();
      break;
    case 'draw2':
    case 'wild4':
    case 'wild6':
    case 'wild10': {
      // Nothing is drawn yet: the cards wait and add up (+2 +2 = 4, +2 +4 = 6). They go to
      // the next player when this turn ends, who takes them or stacks a draw card.
      const power = drawPower(card.value);
      s.pendingDraw = (s.pendingDraw ?? 0) + power;
      s.pendingMin = Math.max(s.pendingMin ?? 0, power);
      emit(s, { type: 'stack', seat, total: s.pendingDraw });
      break;
    }
    case 'shuffle':
      if (p.hand.length > 0) {
        const all = shuffle(s.players.flatMap((pl) => pl.hand), rng);
        for (const pl of s.players) {
          pl.hand = [];
          pl.calledLast = false;
        }
        let to = nextSeat(seat, s.dir, n);
        for (const c of all) {
          s.players[to].hand.push(c);
          to = nextSeat(to, s.dir, n);
        }
        emit(s, { type: 'shuffleHands' });
        handsMoved = true;
      }
      break;
  }

  // Down to one card: that player is UNO automatically (no call needed, no penalty).
  // Announced once the whole selection is down; after a hand swap or shuffle, for anyone.
  if (!opts.more) {
    if (handsMoved) {
      s.players.forEach((pl, i) => {
        if (pl.hand.length === 1) emit(s, { type: 'lastCall', seat: i });
      });
    } else if (p.hand.length === 1) {
      emit(s, { type: 'lastCall', seat });
    }
  }

  if (p.hand.length === 0) {
    endRound(s, seat, rng);
    return { ok: true, state: s };
  }
  // The turn stays with this player until they pass or their time runs out.
  if (colorLater) s.awaitingColor = true;
  s.phase = 'played';
  s.drawnCardId = null;
  s.pendingSteps = steps;
  return { ok: true, state: s };
}

/**
 * Puts several selected cards down at once, in the order given. The first must be
 * playable now; the rest must be the same kind (same number or symbol, +2/+4 together).
 * All or nothing: if any card is not allowed, nothing is played.
 */
export function playCards(
  state: GameState,
  seat: number,
  cardIds: number[],
  chosenColor?: Color,
  rng: Rng = Math.random,
  target?: number,
): Result {
  if (cardIds.length === 0) return fail('Choose a card to play.');
  if (new Set(cardIds).size !== cardIds.length) return fail('Each card can only be chosen once.');
  let s = state;
  const events: GameEvent[] = [];
  for (let i = 0; i < cardIds.length; i++) {
    const r = playCard(s, seat, cardIds[i], chosenColor, rng, { more: i < cardIds.length - 1, target });
    if (!r.ok) return r;
    s = r.state;
    events.push(...s.events);
    if (!isLive(s)) break;
  }
  return { ok: true, state: { ...s, events } };
}

export function drawCard(state: GameState, seat: number, rng: Rng = Math.random): Result {
  const err = checkTurn(state, seat);
  if (err) return fail(err);
  if (state.phase === 'drawn') return fail('You can only draw one card. Play a matching card or pass.');
  if (state.phase === 'played') return fail('You already played a card. Tap Pass to end your turn.');
  if (facingDraw(state)) {
    return fail(`Take the ${state.pendingDraw} cards, or play ${stackHint(state.pendingMin ?? 0)}.`);
  }

  // One draw per turn. The turn does not end: the player may then play any
  // matching card from their hand, or pass.
  const s = begin(state);
  const [card] = take(s, seat, 1, rng);
  emit(s, { type: 'draw', seat, count: card ? 1 : 0, reason: 'turn' });
  s.phase = 'drawn';
  s.drawnCardId = card?.id ?? null;
  return { ok: true, state: s };
}

export function pass(state: GameState, seat: number): Result {
  const err = checkTurn(state, seat);
  if (err) return fail(err);
  if (state.phase === 'turn') return fail('Play a card or draw one before passing.');
  if (state.awaitingColor) return fail('Pick a color for your new cards first.');
  const s = begin(state);
  emit(s, { type: 'pass', seat });
  advance(s, s.phase === 'played' ? (s.pendingSteps ?? 1) : 1);
  return { ok: true, state: s };
}

/**
 * Accept the waiting +2/+4 cards. The player keeps their turn (with fresh time) and may
 * then play matching cards or pass, but not draw again. When `endTurn` is set (their time
 * ran out), the turn moves on straight away.
 */
export function takeCards(state: GameState, seat: number, rng: Rng = Math.random, endTurn = false): Result {
  const err = checkTurn(state, seat);
  if (err) return fail(err);
  if (!facingDraw(state)) return fail('There are no cards to take.');
  const s = begin(state);
  const got = take(s, seat, s.pendingDraw, rng);
  emit(s, { type: 'draw', seat, count: got.length, reason: 'stack' });
  clearPending(s);
  if (endTurn) {
    advance(s, 1);
  } else {
    s.phase = 'drawn';
    s.drawnCardId = null;
    s.turnId++;
  }
  return { ok: true, state: s };
}

export function callLastCard(state: GameState, seat: number): Result {
  const err = checkTurn(state, seat);
  if (err) return fail(err);
  // Call it before the play that leaves you with one card (a selection can go from 3 to 1).
  if (state.players[seat].hand.length < 2) return fail('You already have only one card.');
  const s = begin(state);
  s.players[seat].calledLast = true;
  emit(s, { type: 'lastCall', seat });
  return { ok: true, state: s };
}

/**
 * Turn time ran out: take waiting +2/+4 cards, or draw one card if nothing was drawn or
 * played yet, then move on.
 */
export function timeout(state: GameState, seat: number, rng: Rng = Math.random): Result {
  const err = checkTurn(state, seat);
  if (err) return fail(err);
  if (facingDraw(state)) return takeCards(state, seat, rng, true);
  const s = begin(state);
  if (s.awaitingColor) {
    s.color = mostHeldColor(s.players[seat].hand);
    emit(s, { type: 'colorChosen', seat, color: s.color });
  }
  if (s.phase === 'turn') {
    const got = take(s, seat, 1, rng);
    emit(s, { type: 'draw', seat, count: got.length, reason: 'timeout' });
  } else {
    emit(s, { type: 'pass', seat });
  }
  advance(s, s.phase === 'played' ? (s.pendingSteps ?? 1) : 1);
  return { ok: true, state: s };
}

/** After Wild Shuffle Hands: the player picks the color to match, having seen their new cards. */
export function chooseColor(state: GameState, seat: number, color: Color): Result {
  const err = checkTurn(state, seat);
  if (err) return fail(err);
  if (!state.awaitingColor) return fail('There is no color to choose now.');
  const s = begin(state);
  s.color = color;
  s.awaitingColor = false;
  emit(s, { type: 'colorChosen', seat, color });
  return { ok: true, state: s };
}

/** The color a hand holds the most of (the first such color on a tie). */
export function mostHeldColor(hand: Card[]): Color {
  const counts: Record<Color, number> = { red: 0, yellow: 0, green: 0, blue: 0 };
  for (const c of hand) if (c.color !== 'wild') counts[c.color]++;
  return (Object.keys(counts) as Color[]).reduce((best, c) => (counts[c] > counts[best] ? c : best), 'red');
}

export function nextRound(state: GameState, rng: Rng = Math.random): Result {
  if (state.phase !== 'roundOver') return fail('The round is still going.');
  const s = begin(state);
  dealRound(s, nextSeat(s.starter, 1, s.players.length), rng);
  return { ok: true, state: s };
}

/** Every card in the game, wherever it is. Used by tests to check nothing is lost. */
export function totalCards(s: GameState): number {
  return s.drawPile.length + s.discard.length + s.players.reduce((sum, p) => sum + p.hand.length, 0);
}
