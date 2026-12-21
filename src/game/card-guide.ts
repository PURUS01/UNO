import type { CardColor } from '@/constants/theme';

export type GuideCard = {
  id: string;
  name: string;
  /** Text printed on the card. */
  label: string;
  /** Color used for the example card in the guide. */
  color: CardColor;
  /** How many are in one 108-card deck ("—" for optional cards). */
  count: string;
  /** What happens when you play it. */
  effect: string;
  /** Extra rule or strategy hint. */
  tip?: string;
  points: number;
};

export const DECK_SUMMARY = [
  { label: 'Number cards', value: 76 },
  { label: 'Action cards', value: 24 },
  { label: 'Wild cards', value: 8 },
] as const;

export const DECK_TOTAL = 108;

export const NUMBER_CARDS = {
  colors: ['red', 'yellow', 'green', 'blue'] as const,
  effect:
    'Play a number card on a card of the same color or the same number. One 0 and two of each 1 to 9 in every color.',
  tip: 'Get rid of high numbers early. If someone else wins, they score the numbers left in your hand.',
};

export const ACTION_CARDS: GuideCard[] = [
  {
    id: 'skip',
    name: 'Skip',
    label: '⊘',
    color: 'red',
    count: '8 (2 per color)',
    effect: 'The next player loses their turn.',
    tip: 'With 2 players, you play again straight away.',
    points: 20,
  },
  {
    id: 'reverse',
    name: 'Reverse',
    label: '⇄',
    color: 'yellow',
    count: '8 (2 per color)',
    effect: 'Turn order changes direction, clockwise to counter-clockwise or back.',
    tip: 'With 2 players, Reverse works like Skip.',
    points: 20,
  },
  {
    id: 'draw2',
    name: 'Draw Two',
    label: '+2',
    color: 'green',
    count: '8 (2 per color)',
    effect: 'When your turn ends, the next player must take 2 cards (then they may still play a matching card or pass), or stack their own +2 or +4 to pass the total on.',
    tip: 'Stacked draws add up across players: +2, then +2, then +4 means the next player takes 8. Each player may put down only one power card per turn.',
    points: 20,
  },
];

export const WILD_CARDS: GuideCard[] = [
  {
    id: 'wild',
    name: 'Wild',
    label: 'W',
    color: 'wild',
    count: '4',
    effect: 'Play it on any card, then choose the color the next player must match.',
    tip: 'Pick the color you hold the most of.',
    points: 50,
  },
  {
    id: 'wild4',
    name: 'Wild Draw Four',
    label: '+4',
    color: 'wild',
    count: '4',
    effect: 'Choose the next color. The next player must take 4 cards (then they may still play a matching card or pass), or stack another +4 to pass the total on.',
    tip: 'Play it any time, even if you have the current color. Only a +4, +6 or +10 can go on a +4.',
    points: 50,
  },
];

/**
 * Optional cards: not in the standard deck. The host turns each one on when creating a
 * room, and only cards that are on are shuffled into that room's deck.
 * Each id matches the card value used by the game (and the room setting).
 */
export const SPECIAL_CARDS: (GuideCard & { short: string })[] = [
  {
    id: 'shuffle',
    name: 'Wild Shuffle Hands',
    label: '↻',
    color: 'wild',
    count: '1 per deck',
    short: 'Collects every hand and deals them out again.',
    effect:
      "Collect every player's hand, shuffle them together and deal them out evenly, starting with the next player. Then choose the color, after seeing your new cards.",
    tip: 'Great when someone is about to win.',
    points: 40,
  },
  {
    id: 'skipAll',
    name: 'Skip Everyone',
    label: '⊘⊘',
    color: 'blue',
    count: '4 per deck (1 per color)',
    short: 'Skips everyone else, so you play again.',
    effect: 'Every other player is skipped. After you tap Pass, it is your turn again.',
    points: 30,
  },
  {
    id: 'discardAll',
    name: 'Discard All',
    label: 'ALL',
    color: 'red',
    count: '4 per deck (1 per color)',
    short: 'Puts down all your cards of its color at once.',
    effect: 'Play it and every other card of the same color in your hand goes down with it.',
    tip: 'Can empty half your hand in one move, or even win.',
    points: 30,
  },
  {
    id: 'blank',
    name: 'Blank Wild',
    label: '?',
    color: 'wild',
    count: '2 per deck',
    short: 'Shows the custom rule the host wrote.',
    effect:
      'Choose the next color. The rule the host wrote when creating the room is shown to everyone, for example "Everyone draws 1 card". Players follow it themselves.',
    points: 40,
  },
  {
    id: 'wild6',
    name: 'Wild Draw Six',
    label: '+6',
    color: 'wild',
    count: '2 per deck',
    short: 'Next player takes 6, or stacks a +6 or +10.',
    effect:
      'Choose the next color. When your turn ends, the next player must take 6 cards, or stack a +6 or +10 to pass the total on.',
    tip: 'Play it any time, even if you have the current color. Only a +6 or +10 can go on a +6.',
    points: 50,
  },
  {
    id: 'wild10',
    name: 'Wild Draw Ten',
    label: '+10',
    color: 'wild',
    count: '1 per deck',
    short: 'Next player takes 10, or stacks another +10.',
    effect:
      'Choose the next color. When your turn ends, the next player must take 10 cards, or stack another +10 to pass the total on.',
    tip: 'The biggest draw card, playable any time. Only a +10 can go on a +10.',
    points: 50,
  },
  {
    id: 'swap',
    name: 'Wild Swap Hands',
    label: '⇆',
    color: 'wild',
    count: '2 per deck',
    short: 'Swap your whole hand with a player you choose.',
    effect: 'Choose the next color, then choose a player. You swap your whole hand with theirs.',
    tip: 'Swap with someone you think has fewer cards.',
    points: 40,
  },
];
