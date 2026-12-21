import { describe, expect, it } from '@jest/globals';

import { runBotStep } from '../bot';
import { buildDeck, dealAnimationMs } from '../deck';
import {
  callLastCard,
  chooseColor,
  createGame,
  createTable,
  dealCards,
  drawCard,
  isLive,
  nextRound,
  pass,
  playableCards,
  playCard,
  playCards,
  shuffleDeck,
  takeCards,
  timeout,
  topCard,
  totalCards,
} from '../engine';
import { canPlay } from '../rules';
import type { Card, Color, GameState, NewPlayer } from '../types';

/** Small seeded random generator so tests are repeatable. */
function seeded(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function players(n: number): NewPlayer[] {
  return Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, avatarColor: '#000', isBot: true }));
}

/** Puts a known situation on the table: given hands, top card, and whose turn it is. */
function setup(hands: Card[][], top: Card, turn = 0): GameState {
  const s = createGame(players(hands.length), { startCards: 7, targetScore: 500, shuffleHands: false }, seeded(1));
  const used = new Set([...hands.flat(), top].map((c) => c.id));
  s.players.forEach((p, i) => (p.hand = hands[i]));
  s.discard = [top];
  s.drawPile = buildDeck(1, false).filter((c) => !used.has(c.id));
  s.color = top.color === 'wild' ? 'red' : top.color;
  s.turn = turn;
  s.dir = 1;
  s.phase = 'turn';
  return s;
}

/** Plays a card and then passes, the way a player ends their turn. */
function playAndPass(s: GameState, seat: number, cardId: number, color?: Color) {
  const played = playCard(s, seat, cardId, color);
  if (!played.ok) return played;
  if (played.state.phase !== 'played') return played;
  return pass(played.state, seat);
}

let nextId = 1000;
const card = (color: Card['color'], value: Card['value']): Card => ({ id: nextId++, color, value });

describe('deck', () => {
  it('has 108 cards per deck', () => {
    expect(buildDeck(1, false)).toHaveLength(108);
    expect(buildDeck(2, false)).toHaveLength(216);
    expect(buildDeck(1, true)).toHaveLength(109);
  });

  it('uses two decks for 7 or more players', () => {
    const s = createGame(players(7), undefined, seeded(2));
    expect(totalCards(s)).toBe(216);
  });

  it('deals the start cards and opens with a number card', () => {
    const s = createGame(players(4), { startCards: 5, targetScore: 500, shuffleHands: false }, seeded(3));
    s.players.forEach((p) => expect(p.hand).toHaveLength(5));
    expect(topCard(s).value).toMatch(/^\d$/);
  });
});

describe('matching', () => {
  const top = card('red', '7');
  it('matches by color or number', () => {
    expect(canPlay(card('red', '2'), [], 'red', top)).toBe(true);
    expect(canPlay(card('blue', '7'), [], 'red', top)).toBe(true);
    expect(canPlay(card('blue', '2'), [], 'red', top)).toBe(false);
  });
  it('allows wild draw cards at any time, even holding the current color', () => {
    for (const value of ['wild4', 'wild6', 'wild10'] as const) {
      const w = card('wild', value);
      expect(canPlay(w, [w, card('blue', '1')], 'red', top)).toBe(true);
      expect(canPlay(w, [w, card('red', '1')], 'red', top)).toBe(true);
    }
  });

  it('after taking +2 cards, a +4 can still be played while holding the current color', () => {
    // Player 0 plays a blue +2; player 1 (holding blue cards and a +4) takes the 2 cards.
    const s = setup(
      [[card('blue', 'draw2'), card('red', '1')], [card('wild', 'wild4'), card('blue', '3'), card('blue', '4')], [card('green', '1')]],
      card('blue', '5'),
    );
    const r = playAndPass(s, 0, s.players[0].hand[0].id);
    if (!r.ok) throw new Error(r.error);
    const took = takeCards(r.state, 1);
    if (!took.ok) throw new Error(took.error);
    expect(took.state.color).toBe('blue');
    expect(took.state.players[1].hand.some((c) => c.color === 'blue')).toBe(true);
    const w4 = took.state.players[1].hand.find((c) => c.value === 'wild4')!;
    expect(playableCards(took.state, 1).map((c) => c.id)).toContain(w4.id);
    const played = playCard(took.state, 1, w4.id, 'red');
    expect(played.ok).toBe(true);
  });

  it('lets a player holding the current color put down a +4', () => {
    const s = setup([[card('wild', 'wild4'), card('red', '1'), card('red', '2')], [card('green', '1')], [card('green', '2')]], card('red', '5'));
    const r = playCard(s, 0, s.players[0].hand[0].id, 'blue');
    expect(r.ok).toBe(true);
    expect(r.ok && r.state.pendingDraw).toBe(4);
    expect(r.ok && r.state.color).toBe('blue');
  });
});

describe('action cards', () => {
  it('Skip jumps over the next player', () => {
    const s = setup([[card('red', 'skip'), card('red', '1')], [card('blue', '1'), card('blue', '2')], [card('green', '1'), card('green', '2')]], card('red', '5'));
    const r = playAndPass(s, 0, s.players[0].hand[0].id);
    expect(r.ok && r.state.turn).toBe(2);
  });

  it('Reverse changes direction', () => {
    const s = setup([[card('red', 'reverse'), card('red', '1')], [card('blue', '1'), card('blue', '2')], [card('green', '1'), card('green', '2')]], card('red', '5'));
    const r = playAndPass(s, 0, s.players[0].hand[0].id);
    expect(r.ok && r.state.dir).toBe(-1);
    expect(r.ok && r.state.turn).toBe(2);
  });

  it('Reverse with 2 players lets you play again', () => {
    const s = setup([[card('red', 'reverse'), card('red', '1'), card('red', '2')], [card('blue', '1'), card('blue', '2')]], card('red', '5'));
    const r = playAndPass(s, 0, s.players[0].hand[0].id);
    expect(r.ok && r.state.turn).toBe(0);
  });

  it('Draw Two waits until Pass; the next player takes 2, then may still play or pass', () => {
    const s = setup([[card('red', 'draw2'), card('red', '1')], [card('blue', '1')], [card('green', '1'), card('green', '2')]], card('red', '5'));
    const played = playCard(s, 0, s.players[0].hand[0].id);
    if (!played.ok) throw new Error(played.error);
    expect(played.state.players[1].hand).toHaveLength(1);
    const r = pass(played.state, 0);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.turn).toBe(1);
    expect(r.state.pendingDraw).toBe(2);
    expect(r.state.players[1].hand).toHaveLength(1);
    const took = takeCards(r.state, 1);
    if (!took.ok) throw new Error(took.error);
    expect(took.state.players[1].hand).toHaveLength(3);
    expect(took.state.pendingDraw).toBe(0);
    // Still their turn, with fresh time; they may not draw again.
    expect(took.state.turn).toBe(1);
    expect(took.state.phase).toBe('drawn');
    expect(took.state.turnId).toBe(r.state.turnId + 1);
    expect(drawCard(took.state, 1).ok).toBe(false);
    const passed = pass(took.state, 1);
    expect(passed.ok && passed.state.turn).toBe(2);
  });

  it('after taking +2/+4 cards you may play a matching card', () => {
    const s = setup([[card('red', 'draw2'), card('red', '1')], [card('green', '9')], [card('green', '1')]], card('red', '5'));
    const r = playAndPass(s, 0, s.players[0].hand[0].id);
    if (!r.ok) throw new Error(r.error);
    const took = takeCards(r.state, 1);
    if (!took.ok) throw new Error(took.error);
    // Top card is the red +2: a red card (or another +2) from the new cards could be played.
    const playable = playableCards(took.state, 1);
    if (playable.length > 0) {
      const played = playAndPass(took.state, 1, playable[0].id, 'red');
      expect(played.ok && played.state.turn).toBe(2);
    } else {
      expect(pass(took.state, 1).ok).toBe(true);
    }
  });

  it('Wild Draw Four needs a color and makes the next player draw 4', () => {
    const s = setup([[card('wild', 'wild4'), card('blue', '1'), card('blue', '3')], [card('green', '1')], [card('green', '2')]], card('red', '5'));
    const id = s.players[0].hand[0].id;
    expect(playCard(s, 0, id).ok).toBe(false);
    const r = playAndPass(s, 0, id, 'blue');
    if (!r.ok) throw new Error(r.error);
    expect(r.state.color).toBe('blue');
    expect(r.state.pendingDraw).toBe(4);
    const took = takeCards(r.state, 1);
    if (!took.ok) throw new Error(took.error);
    expect(took.state.players[1].hand).toHaveLength(5);
    expect(took.state.turn).toBe(1);
  });

  it('Shuffle Hands keeps every card in play', () => {
    const s = setup([[card('wild', 'shuffle'), card('red', '1'), card('red', '2')], [card('blue', '1')], [card('green', '1'), card('green', '2'), card('green', '3')]], card('red', '5'));
    const before = totalCards(s);
    const r = playCard(s, 0, s.players[0].hand[0].id, 'green');
    if (!r.ok) throw new Error(r.error);
    expect(totalCards(r.state)).toBe(before);
    expect(r.state.players.map((p) => p.hand.length).sort()).toEqual([2, 2, 2]);
  });

  describe('Shuffle Hands color, picked after the shuffle', () => {
    const shuffleTable = () =>
      setup(
        [[card('wild', 'shuffle'), card('red', '1'), card('red', '2')], [card('blue', '1')], [card('green', '1'), card('green', '2'), card('green', '3')]],
        card('red', '5'),
      );

    it('shuffles first and waits for the color', () => {
      const s = shuffleTable();
      const r = playCard(s, 0, s.players[0].hand[0].id);
      if (!r.ok) throw new Error(r.error);
      expect(r.state.awaitingColor).toBe(true);
      expect(r.state.color).toBe('red');
      expect(r.state.events.some((e) => e.type === 'shuffleHands')).toBe(true);
    });

    it('cannot pass before picking, then the picked color is the one to match', () => {
      const s = shuffleTable();
      let r = playCard(s, 0, s.players[0].hand[0].id);
      if (!r.ok) throw new Error(r.error);
      expect(pass(r.state, 0).ok).toBe(false);
      expect(chooseColor(r.state, 1, 'blue').ok).toBe(false); // not their turn
      r = chooseColor(r.state, 0, 'blue');
      if (!r.ok) throw new Error(r.error);
      expect(r.state.color).toBe('blue');
      expect(r.state.awaitingColor).toBe(false);
      expect(r.state.events).toContainEqual({ type: 'colorChosen', seat: 0, color: 'blue' });
      expect(chooseColor(r.state, 0, 'green').ok).toBe(false); // only once
      r = pass(r.state, 0);
      expect(r.ok && r.state.turn).toBe(1);
    });

    it('picks the color they hold most of when time runs out', () => {
      const s = shuffleTable();
      let r = playCard(s, 0, s.players[0].hand[0].id);
      if (!r.ok) throw new Error(r.error);
      const counts: Record<string, number> = {};
      for (const c of r.state.players[0].hand) counts[c.color] = (counts[c.color] ?? 0) + 1;
      r = timeout(r.state, 0);
      if (!r.ok) throw new Error(r.error);
      expect(counts[r.state.color]).toBe(Math.max(...Object.values(counts)));
      expect(r.state.awaitingColor).toBe(false);
      expect(r.state.turn).toBe(1);
    });

    it('still accepts a color sent with the card (older app versions)', () => {
      const s = shuffleTable();
      const r = playCard(s, 0, s.players[0].hand[0].id, 'green');
      if (!r.ok) throw new Error(r.error);
      expect(r.state.color).toBe('green');
      expect(r.state.awaitingColor).toBeFalsy();
      expect(pass(r.state, 0).ok).toBe(true);
    });

    it('the computer player shuffles, picks a color and passes', () => {
      // Shuffle Hands is the only card that matches, so the computer must play it.
      let s = setup(
        [[card('wild', 'shuffle'), card('blue', '1'), card('blue', '3')], [card('blue', '2')], [card('green', '1'), card('green', '2')]],
        card('red', '5'),
      );
      s.players[0].isBot = true;
      for (let i = 0; i < 5 && s.turn === 0; i++) s = runBotStep(s, 0, seeded(4));
      expect(s.turn).toBe(1);
      expect(s.awaitingColor).toBe(false);
      expect(s.discard.at(-1)?.value).toBe('shuffle');
    });
  });
});

describe('turn rules', () => {
  it('rejects playing out of turn', () => {
    const s = setup([[card('red', '1')], [card('red', '2')]], card('red', '5'));
    expect(playCard(s, 1, s.players[1].hand[0].id).ok).toBe(false);
  });

  it('after drawing a playable card you may play it or pass', () => {
    const s = setup([[card('blue', '1'), card('blue', '2')], [card('green', '1')]], card('red', '5'));
    s.drawPile.push(card('red', '9'));
    const drawn = drawCard(s, 0);
    if (!drawn.ok) throw new Error(drawn.error);
    expect(drawn.state.phase).toBe('drawn');
    expect(playableCards(drawn.state, 0).map((c) => c.value)).toEqual(['9']);
    const passed = pass(drawn.state, 0);
    expect(passed.ok && passed.state.turn).toBe(1);
  });

  it('drawing a card that does not fit keeps your turn until you pass', () => {
    const s = setup([[card('blue', '1'), card('blue', '2')], [card('green', '1')]], card('red', '5'));
    s.drawPile.push(card('green', '9'));
    const drawn = drawCard(s, 0);
    if (!drawn.ok) throw new Error(drawn.error);
    expect(drawn.state.turn).toBe(0);
    expect(drawn.state.phase).toBe('drawn');
    expect(drawCard(drawn.state, 0).ok).toBe(false);
    const passed = pass(drawn.state, 0);
    expect(passed.ok && passed.state.turn).toBe(1);
  });

  it('after drawing you may play any matching card from your hand', () => {
    const s = setup([[card('red', '1'), card('blue', '2')], [card('green', '1')]], card('red', '5'));
    s.drawPile.push(card('green', '9'));
    const drawn = drawCard(s, 0);
    if (!drawn.ok) throw new Error(drawn.error);
    const red1 = drawn.state.players[0].hand.find((c) => c.color === 'red')!;
    const played = playAndPass(drawn.state, 0, red1.id);
    expect(played.ok && played.state.turn).toBe(1);
  });

  it('after playing, the turn stays until you pass', () => {
    const s = setup([[card('red', '1'), card('red', '2'), card('red', '3')], [card('green', '1')]], card('red', '5'));
    const played = playCard(s, 0, s.players[0].hand[0].id);
    if (!played.ok) throw new Error(played.error);
    expect(played.state.turn).toBe(0);
    expect(played.state.phase).toBe('played');
    expect(playCard(played.state, 0, played.state.players[0].hand[0].id).ok).toBe(false);
    expect(drawCard(played.state, 0).ok).toBe(false);
    const passed = pass(played.state, 0);
    expect(passed.ok && passed.state.turn).toBe(1);
  });

  it('you may add cards with the same number in one turn, then pass', () => {
    const s = setup(
      [[card('red', '7'), card('blue', '7'), card('green', '7'), card('blue', '2')], [card('green', '1')]],
      card('red', '5'),
    );
    const [r7, b7, g7, b2] = s.players[0].hand;
    let r = playCard(s, 0, r7.id);
    if (!r.ok) throw new Error(r.error);
    expect(playableCards(r.state, 0).map((c) => c.id).sort()).toEqual([b7.id, g7.id].sort());
    expect(playCard(r.state, 0, b2.id).ok).toBe(false);
    r = playCard(r.state, 0, b7.id);
    if (!r.ok) throw new Error(r.error);
    r = callLastCard(r.state, 0);
    if (!r.ok) throw new Error(r.error);
    r = playCard(r.state, 0, g7.id);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.color).toBe('green');
    expect(r.state.players[0].hand).toHaveLength(1);
    const passed = pass(r.state, 0);
    expect(passed.ok && passed.state.turn).toBe(1);
  });

  it('only one power card per turn: a second +2/+4 cannot be added', () => {
    const s = setup(
      [[card('red', 'draw2'), card('blue', 'draw2'), card('wild', 'wild4'), card('yellow', '1'), card('yellow', '2')], [card('green', '1')], [card('blue', '1')]],
      card('red', '5'),
    );
    const [r2, b2, w4] = s.players[0].hand;
    const r = playCard(s, 0, r2.id);
    if (!r.ok) throw new Error(r.error);
    expect(playableCards(r.state, 0)).toHaveLength(0);
    const second = playCard(r.state, 0, b2.id);
    expect(second.ok).toBe(false);
    expect(!second.ok && second.error).toBe('Only one power card per turn. Tap Pass to end your turn.');
    expect(playCard(r.state, 0, w4.id, 'yellow').ok).toBe(false);
    expect(playCards(s, 0, [r2.id, b2.id]).ok).toBe(false);
    const passed = pass(r.state, 0);
    expect(passed.ok && passed.state.pendingDraw).toBe(2);
  });

  it('a +2 can be stacked with +2 or +4 and the total moves on', () => {
    const s = setup(
      [[card('red', 'draw2'), card('red', '1')], [card('blue', 'draw2'), card('blue', '1')], [card('wild', 'wild4'), card('green', '2')], [card('green', '3')]],
      card('red', '5'),
    );
    let r = playAndPass(s, 0, s.players[0].hand[0].id);
    if (!r.ok) throw new Error(r.error);
    // Facing +2: normal cards and drawing are blocked; Take or stack.
    expect(playableCards(r.state, 1).map((c) => c.value)).toEqual(['draw2']);
    expect(drawCard(r.state, 1).ok).toBe(false);
    expect(playCard(r.state, 1, r.state.players[1].hand[1].id).ok).toBe(false);
    r = playAndPass(r.state, 1, r.state.players[1].hand[0].id);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.turn).toBe(2);
    expect(r.state.pendingDraw).toBe(4);
    r = playAndPass(r.state, 2, r.state.players[2].hand[0].id, 'green');
    if (!r.ok) throw new Error(r.error);
    expect(r.state.turn).toBe(3);
    expect(r.state.pendingDraw).toBe(8);
    const took = takeCards(r.state, 3);
    if (!took.ok) throw new Error(took.error);
    expect(took.state.players[3].hand).toHaveLength(1 + 8);
    expect(took.state.turn).toBe(3);
    const passed = pass(took.state, 3);
    expect(passed.ok && passed.state.turn).toBe(0);
  });

  it('a +2 cannot be stacked on a +4', () => {
    const s = setup([[card('wild', 'wild4'), card('blue', '1')], [card('red', 'draw2'), card('red', '1')], [card('green', '3')]], card('red', '5'));
    const r = playAndPass(s, 0, s.players[0].hand[0].id, 'red');
    if (!r.ok) throw new Error(r.error);
    expect(playableCards(r.state, 1)).toHaveLength(0);
    expect(playCard(r.state, 1, r.state.players[1].hand[0].id).ok).toBe(false);
  });

  it('time running out while facing +2/+4 takes the cards', () => {
    const s = setup([[card('red', 'draw2'), card('red', '1')], [card('blue', '1')], [card('green', '3')]], card('red', '5'));
    const r = playAndPass(s, 0, s.players[0].hand[0].id);
    if (!r.ok) throw new Error(r.error);
    const late = timeout(r.state, 1);
    if (!late.ok) throw new Error(late.error);
    expect(late.state.players[1].hand).toHaveLength(3);
    expect(late.state.turn).toBe(2);
  });

  it('winning with a +2 still gives the next player the cards', () => {
    const s = setup([[card('red', 'draw2')], [card('blue', '7')], [card('green', '3')]], card('red', '5'));
    const r = playCard(s, 0, s.players[0].hand[0].id);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.phase).toBe('gameOver');
    expect(r.state.players[1].hand).toHaveLength(3);
  });

  it('only one Skip per turn; it skips one player', () => {
    const s = setup(
      [[card('red', 'skip'), card('blue', 'skip'), card('red', '1')], [card('green', '1')], [card('green', '2')], [card('green', '3')]],
      card('red', '5'),
    );
    const [rs, bs] = s.players[0].hand;
    const r = playCard(s, 0, rs.id);
    if (!r.ok) throw new Error(r.error);
    expect(playCard(r.state, 0, bs.id).ok).toBe(false);
    const passed = pass(r.state, 0);
    expect(passed.ok && passed.state.turn).toBe(2);
  });

  it('several number cards can still go down together', () => {
    const s = setup([[card('red', '4'), card('blue', '4'), card('red', 'skip')], [card('green', '1')]], card('red', '5'));
    const [r4, b4, sk] = s.players[0].hand;
    const r = playCards(s, 0, [r4.id, b4.id]);
    expect(r.ok).toBe(true);
    // A power card cannot be added to a group of numbers either.
    expect(playCards(s, 0, [r4.id, sk.id]).ok).toBe(false);
  });

  it('time running out after playing moves on without drawing', () => {
    const s = setup([[card('red', 'skip'), card('red', '2'), card('red', '3')], [card('green', '1')], [card('blue', '1')]], card('red', '5'));
    const played = playCard(s, 0, s.players[0].hand[0].id);
    if (!played.ok) throw new Error(played.error);
    const late = timeout(played.state, 0);
    if (!late.ok) throw new Error(late.error);
    expect(late.state.turn).toBe(2);
    expect(late.state.players[0].hand).toHaveLength(2);
  });

  it('you cannot pass without drawing first', () => {
    const s = setup([[card('blue', '1')], [card('green', '1')]], card('red', '5'));
    expect(pass(s, 0).ok).toBe(false);
  });

  it('going down to one card adds no cards and announces UNO', () => {
    const s = setup([[card('red', '1'), card('red', '2')], [card('blue', '1')]], card('red', '5'));
    const r = playCard(s, 0, s.players[0].hand[0].id);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.players[0].hand).toHaveLength(1);
    expect(r.state.events.some((e) => e.type === 'lastCall' && e.seat === 0)).toBe(true);
    expect(r.state.events.some((e) => e.type === 'draw')).toBe(false);
  });

  it('selected cards of the same kind go down together', () => {
    const s = setup(
      [[card('red', '7'), card('blue', '7'), card('green', '7'), card('blue', '2')], [card('green', '1')]],
      card('red', '5'),
    );
    const [r7, b7, g7] = s.players[0].hand;
    const r = playCards(s, 0, [r7.id, b7.id, g7.id]);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.players[0].hand.map((c) => c.value)).toEqual(['2']);
    expect(r.state.color).toBe('green');
    expect(r.state.phase).toBe('played');
    // 4 -> 1 card: UNO is announced once, after the whole selection, and nothing is drawn.
    expect(r.state.events.filter((e) => e.type === 'lastCall')).toHaveLength(1);
    expect(r.state.events.some((e) => e.type === 'draw')).toBe(false);
  });

  it('playing your last two cards together wins', () => {
    const s = setup([[card('red', '7'), card('blue', '7')], [card('green', '1')]], card('red', '5'));
    const ids = s.players[0].hand.map((c) => c.id);
    const r = playCards(s, 0, ids);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.phase).toBe('gameOver');
    expect(r.state.winner).toBe(0);
  });

  it('a selection that leaves one card makes you UNO with no extra cards', () => {
    const s = setup([[card('red', '7'), card('blue', '7'), card('green', '3')], [card('green', '1')]], card('red', '5'));
    const [a, b] = s.players[0].hand;
    const r = playCards(s, 0, [a.id, b.id]);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.players[0].hand).toHaveLength(1);
    expect(r.state.events.some((e) => e.type === 'lastCall' && e.seat === 0)).toBe(true);
  });

  it('a selection with a card of another kind is rejected and nothing is played', () => {
    const s = setup([[card('red', '7'), card('red', '3'), card('blue', '1')], [card('green', '1')]], card('red', '5'));
    const [r7, r3] = s.players[0].hand;
    const r = playCards(s, 0, [r7.id, r3.id]);
    expect(r.ok).toBe(false);
  });

  it('the first player with no cards wins and the game ends', () => {
    const s = setup([[card('red', '1')], [card('blue', '7'), card('wild', 'wild'), card('green', 'skip')]], card('red', '5'));
    const r = playCard(s, 0, s.players[0].hand[0].id);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.phase).toBe('gameOver');
    expect(r.state.winner).toBe(0);
    expect(nextRound(r.state).ok).toBe(false);
    expect(drawCard(r.state, 1).ok).toBe(false);
  });
});

describe('dealing', () => {
  it('a new table waits for the host to deal', () => {
    const s = createTable(players(3), { startCards: 7, targetScore: 500, shuffleHands: false }, seeded(9));
    expect(s.phase).toBe('ready');
    expect(s.players.every((p) => p.hand.length === 0)).toBe(true);
    expect(s.discard).toHaveLength(0);
    expect(s.drawPile).toHaveLength(108);
    expect(drawCard(s, 0).ok).toBe(false);
    expect(isLive(s)).toBe(false);
  });

  it('dealing gives everyone their cards and starts play', () => {
    const table = createTable(players(3), { startCards: 5, targetScore: 500, shuffleHands: false }, seeded(10));
    const r = dealCards(table, seeded(11));
    if (!r.ok) throw new Error(r.error);
    expect(r.state.phase).toBe('turn');
    expect(r.state.players.every((p) => p.hand.length === 5)).toBe(true);
    expect(topCard(r.state).value).toMatch(/^\d$/);
    expect(totalCards(r.state)).toBe(108);
    expect(r.state.events.some((e) => e.type === 'roundStart')).toBe(true);
    expect(dealCards(r.state).ok).toBe(false);
  });

  it('shuffling the deck only reorders the draw pile', () => {
    const s = createGame(players(3), { startCards: 7, targetScore: 500, shuffleHands: false }, seeded(20));
    const r = shuffleDeck(s, 0, seeded(21));
    if (!r.ok) throw new Error(r.error);
    const ids = (cards: Card[]) => cards.map((c) => c.id).sort((a, b) => a - b);
    expect(ids(r.state.drawPile)).toEqual(ids(s.drawPile));
    expect(r.state.drawPile.map((c) => c.id)).not.toEqual(s.drawPile.map((c) => c.id));
    expect(r.state.players.map((p) => p.hand)).toEqual(s.players.map((p) => p.hand));
    expect(topCard(r.state)).toEqual(topCard(s));
    expect(r.state.turn).toBe(s.turn);
    expect(r.state.turnId).toBe(s.turnId);
    expect(r.state.events).toEqual([{ type: 'deckShuffled', seat: 0 }]);
  });

  it('a deck shuffled before the deal is the one dealt from', () => {
    const table = createTable(players(2), { startCards: 3, targetScore: 500, shuffleHands: false }, seeded(30));
    const shuffled = shuffleDeck(table, 0, seeded(31));
    if (!shuffled.ok) throw new Error(shuffled.error);
    const pile = shuffled.state.drawPile;
    const r = dealCards(shuffled.state, seeded(32));
    if (!r.ok) throw new Error(r.error);
    // Cards are dealt one at a time from the top (end) of the shuffled pile.
    const topSix = pile.slice(-6).reverse().map((c) => c.id);
    const dealt = [0, 1, 2].flatMap((i) => [r.state.players[0].hand[i].id, r.state.players[1].hand[i].id]);
    expect(dealt).toEqual(topSix);
  });

  it('the deck cannot be shuffled after the game ends', () => {
    const s = setup([[card('red', '1')], [card('blue', '2')]], card('red', '5'));
    const won = playCard(s, 0, s.players[0].hand[0].id);
    if (!won.ok) throw new Error(won.error);
    expect(shuffleDeck(won.state, 0).ok).toBe(false);
  });

  it('the dealing animation length grows with the deal but stays short', () => {
    expect(dealAnimationMs(2, 7)).toBeLessThan(dealAnimationMs(4, 7));
    expect(dealAnimationMs(10, 15)).toBeLessThan(6000);
  });
});

describe('optional cards', () => {
  const ALL_ON = { skipAll: true, discardAll: true, blank: true, wild6: true, wild10: true, swap: true };

  it('are only in the deck when turned on', () => {
    expect(buildDeck(1, { shuffleHands: false })).toHaveLength(108);
    const deck = buildDeck(1, { shuffleHands: true, extras: ALL_ON });
    const count = (v: string) => deck.filter((c) => c.value === v).length;
    expect(count('skipAll')).toBe(4);
    expect(count('discardAll')).toBe(4);
    expect(count('blank')).toBe(2);
    expect(count('wild6')).toBe(2);
    expect(count('wild10')).toBe(1);
    expect(count('swap')).toBe(2);
    expect(count('shuffle')).toBe(1);
    expect(deck).toHaveLength(108 + 4 + 4 + 2 + 2 + 1 + 2 + 1);
    expect(buildDeck(1, { shuffleHands: false, extras: { wild6: true } }).filter((c) => c.value === 'wild6')).toHaveLength(2);
  });

  it('Skip Everyone brings the turn back to you', () => {
    const s = setup([[card('red', 'skipAll'), card('red', '1')], [card('green', '1')], [card('blue', '1')], [card('yellow', '1')]], card('red', '5'));
    const r = playAndPass(s, 0, s.players[0].hand[0].id);
    expect(r.ok && r.state.turn).toBe(0);
  });

  it('Discard All puts down every card of its color', () => {
    const s = setup(
      [[card('blue', 'discardAll'), card('blue', '1'), card('blue', '7'), card('red', '3')], [card('green', '1')]],
      card('blue', '5'),
    );
    const r = playCard(s, 0, s.players[0].hand[0].id);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.players[0].hand.map((c) => c.value)).toEqual(['3']);
    expect(topCard(r.state).value).toBe('discardAll');
    expect(r.state.events.some((e) => e.type === 'discardAll' && e.count === 2)).toBe(true);
    expect(r.state.events.some((e) => e.type === 'lastCall' && e.seat === 0)).toBe(true);
  });

  it('Discard All can win the game', () => {
    const s = setup([[card('blue', 'discardAll'), card('blue', '1')], [card('green', '1')]], card('blue', '5'));
    const r = playCard(s, 0, s.players[0].hand[0].id);
    expect(r.ok && r.state.phase).toBe('gameOver');
  });

  it("Blank Wild shows the host's rule", () => {
    const s = setup([[card('wild', 'blank'), card('red', '1')], [card('green', '1')]], card('red', '5'));
    s.settings.blankRule = 'Everyone draws 1 card';
    const r = playCard(s, 0, s.players[0].hand[0].id, 'green');
    if (!r.ok) throw new Error(r.error);
    expect(r.state.color).toBe('green');
    expect(r.state.events.some((e) => e.type === 'blank' && e.rule === 'Everyone draws 1 card')).toBe(true);
  });

  it('+6 and +10 stack only with the same or a bigger draw card', () => {
    const s = setup(
      [[card('wild', 'wild6'), card('red', '1')], [card('wild', 'wild4'), card('wild', 'wild10'), card('blue', '1')], [card('green', '1')]],
      card('blue', '5'),
    );
    const r = playAndPass(s, 0, s.players[0].hand[0].id, 'yellow');
    if (!r.ok) throw new Error(r.error);
    expect(r.state.pendingDraw).toBe(6);
    // A +4 is smaller than +6, so only the +10 can be stacked.
    expect(playableCards(r.state, 1).map((c) => c.value)).toEqual(['wild10']);
    const stacked = playAndPass(r.state, 1, r.state.players[1].hand[1].id, 'red');
    if (!stacked.ok) throw new Error(stacked.error);
    expect(stacked.state.pendingDraw).toBe(16);
    expect(stacked.state.turn).toBe(2);
  });

  it('Swap Hands needs a player and swaps whole hands', () => {
    const s = setup(
      [[card('wild', 'swap'), card('red', '1'), card('red', '2'), card('red', '3')], [card('green', '1')], [card('blue', '1'), card('blue', '2')]],
      card('red', '5'),
    );
    const id = s.players[0].hand[0].id;
    expect(playCard(s, 0, id, 'green').ok).toBe(false);
    expect(playCard(s, 0, id, 'green', undefined, { target: 0 }).ok).toBe(false);
    const r = playCard(s, 0, id, 'green', undefined, { target: 1 });
    if (!r.ok) throw new Error(r.error);
    expect(r.state.players[0].hand.map((c) => c.value)).toEqual(['1']);
    expect(r.state.players[1].hand).toHaveLength(3);
    expect(r.state.events.some((e) => e.type === 'swapHands' && e.target === 1)).toBe(true);
    // Swapping left this player with one card: UNO.
    expect(r.state.events.some((e) => e.type === 'lastCall' && e.seat === 0)).toBe(true);
  });
});

describe('full games with bots', () => {
  it.each([2, 3, 4, 6, 7, 10])('%i players: cards are never lost and rounds finish', (n) => {
    for (let game = 0; game < 15; game++) {
      const rng = seeded(n * 100 + game);
      // Every third game also turns on all the optional cards.
      const extras = game % 3 === 0 ? { skipAll: true, discardAll: true, blank: true, wild6: true, wild10: true, swap: true } : {};
      let s = createGame(players(n), { startCards: 7, targetScore: 500, shuffleHands: game % 2 === 0, extras }, rng);
      const total = totalCards(s);
      let steps = 0;
      while (isLive(s)) {
        s = runBotStep(s, s.turn, rng);
        expect(totalCards(s)).toBe(total);
        if (++steps > 5000) throw new Error('Round did not finish');
      }
      expect(s.winner).not.toBeNull();
      expect(s.players[s.winner!].hand).toHaveLength(0);
    }
  });
});
