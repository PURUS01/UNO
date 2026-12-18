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
    tip: 'Only allowed when you have no card of the current color, except when stacking. Only a +4 can go on a +4.',
    points: 50,
  },
];

/**
 * Not in the standard deck. The host will be able to turn these on in room settings later.
 * Wild Draw Four is the biggest draw card; no +6 or +10.
 */
export const SPECIAL_CARDS: GuideCard[] = [
  {
    id: 'shuffle',
    name: 'Wild Shuffle Hands',
    label: '↻',
    color: 'wild',
    count: '—',
    effect:
      "Collect every player's hand, shuffle them together and deal them out evenly, starting with the next player. Then choose the color.",
    tip: 'Great when someone is about to win.',
    points: 40,
  },
];
