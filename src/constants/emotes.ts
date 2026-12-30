/**
 * Emotes players can send during an online game: a little character acts them out over
 * the sender's seat for everyone at the table. Each player picks up to WHEEL_SIZE of them
 * for their emote wheel in Settings.
 *
 * Each emote is a loop of body poses (see EmoteFigure). Never remove or rename an emote id
 * that has been released: other players may still send it.
 */

/** An emote is its id, e.g. 'wave'. Only ids in the catalog are accepted. */
export type Emote = string;

/** A limb: [shoulder or hip angle, elbow or knee angle], in degrees. */
export type Limb = readonly [number, number];

/**
 * One body pose. Angles are in degrees and mirror for the two sides: for both arms and
 * both legs, 0 hangs straight down, positive swings outward (90 = straight out to the
 * side, 180 = straight up) and negative swings across the body. Elbows and knees bend
 * the same way, relative to the upper limb.
 */
export type Pose = {
  /** Left arm (screen left). */
  la?: Limb;
  /** Right arm (screen right). */
  ra?: Limb;
  /** Left leg. */
  ll?: Limb;
  /** Right leg. */
  rl?: Limb;
  /** Torso lean; positive leans right. */
  t?: number;
  /** Head tilt; positive tilts right. */
  h?: number;
  /** Jump height, in body units. Crouches need no `y`: bent knees lower the body, feet stay down. */
  y?: number;
  /** Shift sideways; positive moves right. */
  x?: number;
  /** Turn the whole body around the hips; positive is clockwise. */
  r?: number;
};

export type EmoteInfo = {
  id: Emote;
  name: string;
  /** Milliseconds from one pose to the next. */
  step: number;
  poses: readonly Pose[];
  /** Whole turns the body spins during one loop (flips and spins). */
  spin?: number;
  /** Which pose is the still picture shown in lists (default: the first). */
  still?: number;
};

export type EmoteGroup = { title: string; icon: string; emotes: readonly EmoteInfo[] };

const m = (id: string, name: string, step: number, poses: Pose[], spin?: number, still?: number): EmoteInfo => ({
  id,
  name,
  step,
  poses,
  spin,
  still,
});

/* Feet stay on the floor by themselves: bending the knees lowers the body. Use `y` only
 * for jumps. Good moves have a wind-up before the action, and land with bent knees. */
export const EmoteGroups: readonly EmoteGroup[] = [
  {
    title: 'Hello',
    icon: '👋',
    emotes: [
      m('wave', 'Hey there!', 220, [
        { ra: [145, 55], la: [12, -10], t: -2, h: -4, ll: [8, 0], rl: [3, 0] },
        { ra: [150, -25], la: [12, -10], t: 2, h: 4, ll: [8, 0], rl: [3, 0] },
      ]),
      m(
        'salute',
        'Salute',
        330,
        [
          { ra: [20, -30], la: [8, -5], ll: [3, 0], rl: [3, 0] },
          { ra: [115, 125], la: [8, -5], h: -4, ll: [3, 0], rl: [3, 0] },
          { ra: [115, 125], la: [8, -5], h: -2, t: -1, ll: [3, 0], rl: [3, 0] },
          { ra: [115, 125], la: [8, -5], h: -3, ll: [3, 0], rl: [3, 0] },
        ],
        undefined,
        1,
      ),
      m(
        'upTop',
        'Up top!',
        200,
        [
          { la: [30, 0], ra: [30, 0], ll: [22, -44], rl: [22, -44], h: 6 },
          { la: [172, 0], ra: [172, 0], y: 9, ll: [6, -8], rl: [6, -8], h: -6 },
          { la: [150, 20], ra: [150, 20], ll: [16, -32], rl: [16, -32] },
        ],
        undefined,
        1,
      ),
      m('clap', 'Applause', 140, [
        { la: [30, -75], ra: [30, -75], h: 4, ll: [8, -14], rl: [8, -14] },
        { la: [45, -25], ra: [45, -25], h: -3 },
      ]),
      m(
        'cheer',
        "Let's go!",
        190,
        [
          { ra: [60, -100], la: [40, -100], ll: [20, -40], rl: [20, -40], h: 6 },
          { ra: [172, 0], la: [40, -110], y: 8, ll: [6, -10], rl: [12, -30], h: -8 },
          { ra: [130, 50], la: [40, -100], ll: [15, -30], rl: [15, -30] },
        ],
        undefined,
        1,
      ),
      m('shy', 'Oh, hi…', 420, [
        { la: [20, -120], ra: [25, -110], h: 12, t: 4, ll: [-3, 0], rl: [8, 15] },
        { la: [20, -125], ra: [25, -115], h: 16, t: 6, ll: [-3, 0], rl: [14, 25] },
        { la: [20, -120], ra: [100, 70], h: 14, t: 5, ll: [-3, 0], rl: [10, 18] },
      ]),
      m('peace', 'Peace Out', 340, [
        { ra: [140, 35], la: [45, -100], h: 8, x: -1, ll: [8, 0], rl: [3, 0] },
        { ra: [155, 15], la: [45, -100], h: 2, x: 1, ll: [3, 0], rl: [8, 0] },
      ]),
      m(
        'kiss',
        'Blow a Kiss',
        300,
        [
          { ra: [-15, -150], h: -6 },
          { ra: [-15, -152], h: -9 },
          { ra: [115, 15], h: 8, t: 3, rl: [15, -60] },
          { ra: [118, 10], h: 9, t: 3, rl: [15, -60] },
        ],
        undefined,
        2,
      ),
      m('bigWave', 'Big Wave', 320, [
        { la: [160, -25], ra: [160, 25], t: -6, ll: [10, -18], rl: [4, 0] },
        { la: [160, 25], ra: [160, -25], t: 6, ll: [4, 0], rl: [10, -18] },
      ]),
      m('hug', 'Hug me!', 380, [
        { la: [100, 20], ra: [100, 20], h: -4 },
        { la: [40, -115], ra: [40, -115], h: 10 },
        { la: [40, -120], ra: [40, -120], h: 14, t: -6, ll: [8, -12] },
        { la: [40, -120], ra: [40, -120], h: 6, t: 6, rl: [8, -12] },
      ]),
    ],
  },
  {
    title: 'Dance',
    icon: '🕺',
    emotes: [
      m('disco', 'Disco Fever', 250, [
        { ra: [145, 0], la: [30, -60], t: -5, x: -2, ll: [12, -12], rl: [4, 0] },
        { ra: [-25, -20], la: [30, -60], t: 6, x: 3, ll: [4, 0], rl: [14, -22] },
      ]),
      // Robots move in snaps: each pose is held before the next.
      m('robot', 'Robo Moves', 150, [
        { la: [90, 90], ra: [90, -90], h: 10 },
        { la: [90, 90], ra: [90, -90], h: 10 },
        { la: [90, -90], ra: [90, 90], h: -10 },
        { la: [90, -90], ra: [90, 90], h: -10 },
      ]),
      m('chicken', 'Funky Chicken', 170, [
        { la: [55, -140], ra: [55, -140], ll: [12, -14], rl: [12, -14] },
        { la: [95, -150], ra: [95, -150], ll: [20, -36], rl: [20, -36], h: 8 },
        { la: [55, -140], ra: [55, -140], ll: [12, -14], rl: [12, -14] },
        { la: [95, -150], ra: [95, -150], ll: [20, -36], rl: [20, -36], h: -8 },
      ]),
      m('jacks', 'Jumping Jacks', 230, [
        { la: [165, 0], ra: [165, 0], ll: [24, 0], rl: [24, 0], y: 5 },
        { la: [10, -5], ra: [10, -5], ll: [6, -16], rl: [6, -16] },
      ]),
      m('swing', 'Arm Swing', 180, [
        { la: [-30, 0], ra: [40, 0], t: -5, x: -3, ll: [4, 0], rl: [12, -10] },
        { la: [40, 0], ra: [-30, 0], t: 5, x: 3, ll: [12, -10], rl: [4, 0] },
      ]),
      m('twist', 'The Twist', 220, [
        { la: [50, 60], ra: [50, -60], ll: [25, -40], rl: [-5, 20], t: -10 },
        { la: [50, -60], ra: [50, 60], ll: [-5, 20], rl: [25, -40], t: 10 },
      ]),
      m('roof', 'Raise the Roof', 240, [
        { la: [100, 85], ra: [100, 85], ll: [12, -26], rl: [12, -26], h: 5 },
        { la: [125, 55], ra: [125, 55], h: -5 },
      ]),
      m(
        'cartwheel',
        'Cartwheel',
        200,
        [
          { la: [100, 0], ra: [100, 0], ll: [24, 0], rl: [24, 0], r: 0 },
          { la: [100, 0], ra: [100, 0], ll: [30, 0], rl: [30, 0], r: 90, y: 6 },
          { la: [100, 0], ra: [100, 0], ll: [30, 0], rl: [30, 0], r: 180, y: 8 },
          { la: [100, 0], ra: [100, 0], ll: [30, 0], rl: [30, 0], r: 270, y: 6 },
        ],
        1,
      ),
      m('dab', 'Dab', 300, [
        { la: [130, 0], ra: [-130, -45], h: -25, t: -5, ll: [10, -10] },
        { la: [132, 0], ra: [-130, -48], h: -27, t: -5, ll: [10, -10] },
        { ra: [130, 0], la: [-130, -45], h: 25, t: 5, rl: [10, -10] },
        { ra: [132, 0], la: [-130, -48], h: 27, t: 5, rl: [10, -10] },
      ]),
      m('sprinkler', 'Sprinkler', 170, [
        { la: [140, 110], ra: [105, 0], ll: [14, -30], rl: [4, 0], h: 4 },
        { la: [140, 110], ra: [85, 0], ll: [14, -26], rl: [4, 0], h: 2 },
        { la: [140, 110], ra: [65, 0], ll: [14, -30], rl: [4, 0], h: 0 },
        { la: [140, 110], ra: [45, 0], ll: [14, -26], rl: [4, 0], h: -2 },
      ]),
      m('shuffle', 'Shuffle', 150, [
        { ll: [38, -15], rl: [4, -10], la: [30, -85], ra: [60, -120], y: 2, t: 3 },
        { ll: [4, -10], rl: [38, -15], la: [60, -120], ra: [30, -85], y: 2, t: -3 },
      ]),
      m('groove', 'Groove', 300, [
        { x: -4, t: -5, h: -8, ll: [14, 0], rl: [-6, 0], la: [45, -70], ra: [25, -95] },
        { ll: [10, -18], rl: [10, -18], la: [30, -80], ra: [30, -80] },
        { x: 4, t: 5, h: 8, ll: [-6, 0], rl: [14, 0], la: [25, -95], ra: [45, -70] },
        { ll: [10, -18], rl: [10, -18], la: [30, -80], ra: [30, -80] },
      ]),
      m('wiggle', 'Wiggle', 190, [
        { x: -4, t: 8, h: -6, la: [60, 70], ra: [60, 70], ll: [15, -25], rl: [10, -20] },
        { x: 4, t: -8, h: 6, la: [60, 70], ra: [60, 70], ll: [10, -20], rl: [15, -25] },
      ]),
      m('armWave', 'Arm Wave', 230, [
        { la: [90, 40], ra: [90, -40], t: -3, h: 5, ll: [8, -10] },
        { la: [95, -40], ra: [95, 40], t: 3, h: -5, rl: [8, -10] },
      ]),
      m('bounce', 'Bounce', 200, [
        { ll: [16, -32], rl: [16, -32], la: [40, -95], ra: [40, -95], h: 7 },
        { y: 1, la: [50, -60], ra: [50, -60], h: -3 },
      ]),
    ],
  },
  {
    title: 'Funny',
    icon: '😂',
    emotes: [
      m(
        'facepalm',
        'Facepalm',
        320,
        [
          { ra: [12, -8], h: 0 },
          { ra: [-25, -148], h: 12, t: 3 },
          { ra: [-25, -150], h: 8, t: 2 },
          { ra: [-25, -148], h: 14, t: 3 },
        ],
        undefined,
        1,
      ),
      m(
        'shrug',
        'Whatever',
        300,
        [
          { la: [15, -10], ra: [15, -10] },
          { la: [55, 85], ra: [55, 85], h: 12, y: 1 },
          { la: [52, 80], ra: [52, 80], h: -10, y: 1 },
        ],
        undefined,
        1,
      ),
      m('tantrum', 'Tantrum', 120, [
        { la: [150, 30], ra: [60, -40], ll: [45, -90], rl: [4, 0], h: -8 },
        { la: [60, -40], ra: [150, 30], rl: [45, -90], ll: [4, 0], h: 8 },
      ]),
      m('laugh', 'LOL', 120, [
        { la: [20, -105], ra: [20, -105], t: -4, h: -12, ll: [8, -14], rl: [8, -14] },
        { la: [22, -100], ra: [22, -100], t: 4, h: 12 },
      ]),
      m('cry', 'Boo hoo', 200, [
        { la: [-5, -165], ra: [-5, -165], h: -6, ll: [-3, 0], rl: [-3, 0] },
        { la: [-5, -160], ra: [-5, -160], h: 6, ll: [-3, 6], rl: [-3, 6] },
      ]),
      m('snooze', 'Snooze', 520, [
        { la: [5, 0], ra: [5, 0], h: 10, t: 3 },
        { la: [4, 0], ra: [4, 0], h: 28, t: 8, ll: [5, -10], rl: [5, -10] },
        { la: [4, 0], ra: [4, 0], h: 32, t: 9, ll: [5, -12], rl: [5, -12] },
        { la: [14, -10], ra: [14, -10], h: -4, t: 0 },
      ]),
      m('noodle', 'Wobbly Noodle', 200, [
        { la: [70, 60], ra: [40, -60], t: -14, h: 18, ll: [20, -30], rl: [-5, 30], x: -3 },
        { la: [40, -60], ra: [70, 60], t: 14, h: -18, ll: [-5, 30], rl: [20, -30], x: 3 },
      ]),
      m('scared', 'Scaredy Cat', 75, [
        { ll: [20, -40], rl: [20, -40], la: [-10, -160], ra: [-10, -160], x: -1, h: -4 },
        { ll: [20, -40], rl: [20, -40], la: [-10, -160], ra: [-10, -160], x: 1, h: 4 },
      ]),
      m(
        'yawn',
        'Big Yawn',
        600,
        [
          { h: 4 },
          { la: [168, 5], ra: [168, 5], y: 1, h: -8 },
          { la: [170, 0], ra: [170, 0], y: 1, h: -10 },
          { la: [40, 30], ra: [40, 30], h: 6 },
        ],
        undefined,
        2,
      ),
      m(
        'faint',
        'Fainted',
        380,
        [
          { h: 18, t: 6, la: [20, 0], ra: [20, 0], ll: [8, -12], rl: [8, -12] },
          { h: 25, t: 10, r: 20, la: [40, 0], ra: [30, 0], ll: [10, -20], rl: [6, -10] },
          { r: 90, y: -17, h: 10, la: [170, 0], ra: [100, 0], ll: [10, 0], rl: [0, 0] },
          { r: 90, y: -17, h: 10, la: [170, 0], ra: [100, 0], ll: [10, 0], rl: [0, 0] },
          { r: 90, y: -17, h: 12, la: [170, 0], ra: [100, 0], ll: [10, 0], rl: [0, 0] },
        ],
        undefined,
        2,
      ),
      m('dizzy', 'Dizzy', 260, [
        { x: -3, t: -7, h: 14, la: [55, 25], ra: [45, -20] },
        { h: 4, la: [50, 0], ra: [50, 0], ll: [10, -14] },
        { x: 3, t: 7, h: -14, la: [45, -20], ra: [55, 25] },
        { h: -4, la: [50, 0], ra: [50, 0], rl: [10, -14] },
      ]),
      m('oops', 'Oops!', 260, [
        { la: [-20, -150], ra: [-20, -150], rl: [30, -80], h: 10 },
        { la: [-20, -155], ra: [-20, -155], rl: [25, -70], h: 4, y: 2 },
      ]),
    ],
  },
  {
    title: 'Show-off',
    icon: '💪',
    emotes: [
      m('flex', 'Muscles', 300, [
        { la: [85, 85], ra: [85, 85], ll: [12, 0], rl: [12, 0] },
        { la: [95, 105], ra: [95, 105], ll: [12, -8], rl: [12, 0], t: -4, h: 4 },
        { la: [95, 105], ra: [95, 105], ll: [12, 0], rl: [12, -8], t: 4, h: -4 },
      ]),
      m(
        'kick',
        'Kung Fu Kick',
        180,
        [
          { la: [70, -120], ra: [70, -120], ll: [20, -24], rl: [20, -24] },
          { la: [70, -120], ra: [70, -120], ll: [10, -10], rl: [70, -110], t: -4 },
          { la: [100, 0], ra: [60, -110], ll: [-4, 0], rl: [100, 0], t: -12, h: -8 },
          { la: [70, -120], ra: [70, -120], ll: [10, -10], rl: [70, -110], t: -4 },
        ],
        undefined,
        2,
      ),
      m(
        'flip',
        'Backflip',
        220,
        [
          { la: [150, 0], ra: [150, 0], ll: [22, -50], rl: [22, -50], r: 0 },
          { la: [172, 0], ra: [172, 0], ll: [6, 0], rl: [6, 0], y: 10, r: 0 },
          { la: [120, -60], ra: [120, -60], ll: [60, -120], rl: [60, -120], y: 30, r: 180 },
          { la: [140, 0], ra: [140, 0], ll: [18, -40], rl: [18, -40], r: 360 },
        ],
        1,
        1,
      ),
      m('guitar', 'Air Guitar', 140, [
        { la: [70, -15], ra: [25, -95], ll: [22, -32], rl: [22, -32], h: 14, t: -6 },
        { la: [70, -15], ra: [35, -65], ll: [22, -32], rl: [22, -32], h: -6, t: -6 },
      ]),
      m('run', 'Run Run Run', 140, [
        { la: [35, -90], ra: [-20, -80], ll: [60, -110], rl: [4, -6], y: 3 },
        { la: [-20, -80], ra: [35, -90], rl: [60, -110], ll: [4, -6], y: 3 },
      ]),
      m('crane', 'Crane Pose', 500, [
        { la: [150, 40], ra: [150, 40], ll: [70, -120], rl: [2, 0], t: 2 },
        { la: [140, 30], ra: [140, 30], ll: [70, -120], rl: [2, -4], t: -2 },
      ]),
      m(
        'boxing',
        'Boxing',
        140,
        [
          { la: [40, -140], ra: [40, -140], ll: [14, -22], rl: [14, -22] },
          { la: [88, 0], ra: [40, -140], ll: [14, -22], rl: [14, -18], t: -6 },
          { la: [40, -140], ra: [40, -140], ll: [14, -22], rl: [14, -22] },
          { ra: [88, 0], la: [40, -140], ll: [14, -18], rl: [14, -22], t: 6 },
        ],
        undefined,
        1,
      ),
      m(
        'champion',
        'Champion',
        200,
        [
          { la: [40, -60], ra: [40, -60], ll: [20, -40], rl: [20, -40], h: 6 },
          { la: [155, 20], ra: [155, 20], y: 8, ll: [6, -12], rl: [6, -12], h: -8 },
          { la: [120, 70], ra: [120, 70], ll: [14, -28], rl: [14, -28] },
        ],
        undefined,
        1,
      ),
      m(
        'splits',
        'The Splits',
        320,
        [
          { la: [150, 0], ra: [150, 0] },
          { la: [100, 0], ra: [100, 0], ll: [85, 0], rl: [85, 0] },
          { la: [100, 5], ra: [100, 5], ll: [85, 0], rl: [85, 0], h: 6 },
          { la: [100, 0], ra: [100, 0], ll: [85, 0], rl: [85, 0], h: -6 },
        ],
        undefined,
        2,
      ),
      m('hero', 'Hero Pose', 500, [
        { la: [45, -100], ra: [45, -100], ll: [14, 0], rl: [14, 0], h: -5 },
        { la: [45, -100], ra: [45, -100], ll: [14, 0], rl: [14, 0], h: 5, y: 1 },
      ]),
    ],
  },
];

export const AllEmotes: readonly EmoteInfo[] = EmoteGroups.flatMap((g) => g.emotes);

const byId = new Map(AllEmotes.map((info) => [info.id, info]));

export function emoteInfo(id: Emote): EmoteInfo | undefined {
  return byId.get(id);
}

export function isEmote(value: unknown): value is Emote {
  return typeof value === 'string' && byId.has(value);
}

/** How many emotes fit on a player's wheel. */
export const WHEEL_SIZE = 10;

/** Cleans a saved list: known emotes only, no repeats, at most WHEEL_SIZE. */
export function cleanEmotes(list: unknown): Emote[] {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter(isEmote))].slice(0, WHEEL_SIZE);
}

/** The wheel for players who have not picked their own. */
export const DefaultEmotes: readonly Emote[] = [
  'wave',
  'clap',
  'cheer',
  'disco',
  'dab',
  'swing',
  'laugh',
  'facepalm',
  'tantrum',
  'flip',
];

/** How long an emote plays over a seat. */
export const EMOTE_MS = 3500;

/** Minimum time between two emotes from the same player. */
export const EMOTE_COOLDOWN_MS = 1200;
