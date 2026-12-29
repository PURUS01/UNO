/**
 * Cute cartoon avatars ("buddies") players can pick instead of a plain color.
 *
 * Each buddy has its own background color code, and that code is what gets saved and
 * shared as the player's avatar color. So the server, rooms and games need no changes:
 * any screen that sees one of these codes draws the buddy. Older app versions simply show
 * the colored circle with the player's initial.
 *
 * Keep every color unique, and different from AllAvatarColors (a test checks this).
 * Never change a buddy's color once released: players have it saved.
 */
export type AvatarBuddy = { emoji: string; name: string; color: string };
export type AvatarBuddyGroup = { title: string; icon: string; buddies: readonly AvatarBuddy[] };

/** Shown as tabs in the picker. Add new buddies at the end of a group. */
export const AvatarBuddyGroups: readonly AvatarBuddyGroup[] = [
  {
    title: 'Animals',
    icon: '🐼',
    buddies: [
      { emoji: '🐶', name: 'Puppy', color: '#F0A35E' },
      { emoji: '🐱', name: 'Kitty', color: '#F6C15B' },
      { emoji: '🐼', name: 'Panda', color: '#7FCBB5' },
      { emoji: '🦊', name: 'Fox', color: '#F2845C' },
      { emoji: '🐸', name: 'Frog', color: '#8CD46A' },
      { emoji: '🐵', name: 'Monkey', color: '#C99A6B' },
      { emoji: '🐯', name: 'Tiger', color: '#F5B041' },
      { emoji: '🦁', name: 'Lion', color: '#E9B949' },
      { emoji: '🐨', name: 'Koala', color: '#A9B8C9' },
      { emoji: '🐰', name: 'Bunny', color: '#F4A6C0' },
      { emoji: '🐻', name: 'Bear', color: '#B5835A' },
      { emoji: '🐷', name: 'Piggy', color: '#F7A1B5' },
      { emoji: '🐧', name: 'Penguin', color: '#6FA8DC' },
      { emoji: '🦄', name: 'Unicorn', color: '#C39BE8' },
      { emoji: '🐙', name: 'Octopus', color: '#E883A8' },
      { emoji: '🐢', name: 'Turtle', color: '#6CC28E' },
      { emoji: '🦖', name: 'Dino', color: '#59B97A' },
      { emoji: '🐳', name: 'Whale', color: '#5DADE2' },
      { emoji: '👻', name: 'Ghost', color: '#9AA5D6' },
      { emoji: '👽', name: 'Alien', color: '#7ED6A5' },
      { emoji: '🤖', name: 'Robot', color: '#8E9EB5' },
      { emoji: '🐲', name: 'Dragon', color: '#4FBF9F' },
      { emoji: '🦉', name: 'Owl', color: '#A88B6E' },
      { emoji: '🐝', name: 'Bee', color: '#F9D162' },
    ],
  },
  {
    title: 'Faces',
    icon: '😄',
    buddies: [
      { emoji: '😀', name: 'Smiley', color: '#5BA4E6' },
      { emoji: '😂', name: 'LOL', color: '#F28C8C' },
      { emoji: '🥰', name: 'Lovely', color: '#F5A3C7' },
      { emoji: '😜', name: 'Silly', color: '#7BC8A4' },
      { emoji: '🤩', name: 'Star eyes', color: '#9B87E8' },
      { emoji: '😇', name: 'Angel', color: '#8CC8F0' },
      { emoji: '🤓', name: 'Nerd', color: '#6FB7A0' },
      { emoji: '🥳', name: 'Party', color: '#E879B0' },
      { emoji: '😴', name: 'Sleepy', color: '#8D9BD9' },
      { emoji: '🤪', name: 'Crazy', color: '#F2945B' },
      { emoji: '😈', name: 'Devil', color: '#A46CD6' },
      { emoji: '🤡', name: 'Clown', color: '#F07A86' },
      { emoji: '🥶', name: 'Frozen', color: '#7CC6E8' },
      { emoji: '🤯', name: 'Mind blown', color: '#E9874F' },
      { emoji: '😋', name: 'Yummy', color: '#F3A66B' },
      { emoji: '🤗', name: 'Hug', color: '#E9A1B9' },
      { emoji: '😏', name: 'Smirk', color: '#7FA7D9' },
      { emoji: '🙃', name: 'Upside down', color: '#5FBF9A' },
    ],
  },
  {
    title: 'Sports',
    icon: '⚽',
    buddies: [
      { emoji: '⚽', name: 'Football', color: '#4CAF6E' },
      { emoji: '🏀', name: 'Basketball', color: '#F08A4B' },
      { emoji: '🏏', name: 'Cricket', color: '#69B580' },
      { emoji: '🏈', name: 'Rugby', color: '#B06F45' },
      { emoji: '⚾', name: 'Baseball', color: '#7FB2E5' },
      { emoji: '🎾', name: 'Tennis', color: '#B8D85A' },
      { emoji: '🏐', name: 'Volleyball', color: '#F7C95E' },
      { emoji: '🏓', name: 'Ping pong', color: '#E46A6A' },
      { emoji: '🏸', name: 'Badminton', color: '#8FC9E8' },
      { emoji: '🥊', name: 'Boxing', color: '#D95550' },
      { emoji: '🎳', name: 'Bowling', color: '#9C8CE0' },
      { emoji: '⛳', name: 'Golf', color: '#76C68F' },
      { emoji: '🏒', name: 'Hockey', color: '#86A9D9' },
      { emoji: '🛹', name: 'Skateboard', color: '#F0B36A' },
      { emoji: '🏊', name: 'Swimmer', color: '#4FB3D9' },
      { emoji: '🚴', name: 'Cyclist', color: '#A3D16B' },
      { emoji: '🏆', name: 'Trophy', color: '#E8C04A' },
      { emoji: '🥇', name: 'Gold medal', color: '#5C8FD6' },
    ],
  },
  {
    title: 'Games',
    icon: '🎮',
    buddies: [
      { emoji: '🎮', name: 'Gamer', color: '#7A6FE0' },
      { emoji: '🕹️', name: 'Joystick', color: '#E26FA0' },
      { emoji: '🎲', name: 'Dice', color: '#EF6F61' },
      { emoji: '🃏', name: 'Joker', color: '#6E85D9' },
      { emoji: '🎯', name: 'Bullseye', color: '#F2A0A0' },
      { emoji: '🎱', name: 'Pool ball', color: '#3FA88C' },
      { emoji: '♟️', name: 'Chess', color: '#C8B8A6' },
      { emoji: '🧩', name: 'Puzzle', color: '#62C2C9' },
      { emoji: '🚀', name: 'Rocket', color: '#4B5FA8' },
      { emoji: '👑', name: 'Crown', color: '#B38BE3' },
      { emoji: '🥷', name: 'Ninja', color: '#5E6B7D' },
      { emoji: '🧙', name: 'Wizard', color: '#8A6CC9' },
      { emoji: '😎', name: 'Cool', color: '#F4CF4F' },
      { emoji: '🤠', name: 'Cowboy', color: '#D8A26A' },
      { emoji: '🍕', name: 'Pizza', color: '#F3B25F' },
      { emoji: '🍩', name: 'Donut', color: '#F49AC1' },
      { emoji: '🌈', name: 'Rainbow', color: '#8ECDF0' },
      { emoji: '🔥', name: 'Fire', color: '#F27A3F' },
    ],
  },
  {
    title: 'Food',
    icon: '🍔',
    buddies: [
      { emoji: '🍔', name: 'Burger', color: '#E8A55A' },
      { emoji: '🍟', name: 'Fries', color: '#E35D5D' },
      { emoji: '🌮', name: 'Taco', color: '#F2BC57' },
      { emoji: '🍦', name: 'Ice cream', color: '#F7B2CF' },
      { emoji: '🧁', name: 'Cupcake', color: '#C9A2E6' },
      { emoji: '🍉', name: 'Watermelon', color: '#7CCB7F' },
      { emoji: '🍓', name: 'Strawberry', color: '#F48C8C' },
      { emoji: '🍌', name: 'Banana', color: '#F6D265' },
      { emoji: '🍒', name: 'Cherry', color: '#EA6B7A' },
      { emoji: '🥑', name: 'Avocado', color: '#97C76A' },
      { emoji: '🍪', name: 'Cookie', color: '#C79563' },
      { emoji: '🍫', name: 'Chocolate', color: '#A37150' },
      { emoji: '🍿', name: 'Popcorn', color: '#E8616B' },
      { emoji: '🥤', name: 'Soda', color: '#64B9E3' },
      { emoji: '🍣', name: 'Sushi', color: '#F29A7A' },
      { emoji: '🥨', name: 'Pretzel', color: '#D9A066' },
      { emoji: '🍭', name: 'Lollipop', color: '#E994D6' },
      { emoji: '🍰', name: 'Cake', color: '#F5B9A6' },
    ],
  },
  {
    title: 'Heroes',
    icon: '🦸',
    buddies: [
      { emoji: '🦸', name: 'Superhero', color: '#E2545F' },
      { emoji: '🦹', name: 'Villain', color: '#6B5CA8' },
      { emoji: '🧚', name: 'Fairy', color: '#D9A2F0' },
      { emoji: '🧜', name: 'Mermaid', color: '#4CC0B7' },
      { emoji: '🧛', name: 'Vampire', color: '#8E4D6E' },
      { emoji: '🧞', name: 'Genie', color: '#5A8FE0' },
      { emoji: '🧟', name: 'Zombie', color: '#7FA36B' },
      { emoji: '🧝', name: 'Elf', color: '#6DBF6F' },
      { emoji: '👸', name: 'Princess', color: '#F29BC9' },
      { emoji: '🤴', name: 'Prince', color: '#5F7FD1' },
      { emoji: '🎅', name: 'Santa', color: '#D94848' },
      { emoji: '🕵️', name: 'Detective', color: '#8B7B6B' },
      { emoji: '👮', name: 'Police', color: '#4D74C4' },
      { emoji: '👷', name: 'Builder', color: '#F0A93E' },
      { emoji: '💂', name: 'Guard', color: '#C75B5B' },
      { emoji: '👾', name: 'Invader', color: '#9D7BE0' },
      { emoji: '💀', name: 'Skull', color: '#6F7787' },
      { emoji: '🎃', name: 'Pumpkin', color: '#EE8A3C' },
    ],
  },
  {
    title: 'Nature',
    icon: '🌟',
    buddies: [
      { emoji: '🌟', name: 'Star', color: '#5B6CC9' },
      { emoji: '🌙', name: 'Moon', color: '#3E4A8A' },
      { emoji: '☀️', name: 'Sun', color: '#F6B73C' },
      { emoji: '🪐', name: 'Planet', color: '#7064C2' },
      { emoji: '☄️', name: 'Comet', color: '#45549E' },
      { emoji: '⚡', name: 'Lightning', color: '#6D59C9' },
      { emoji: '❄️', name: 'Snowflake', color: '#6CB4E4' },
      { emoji: '🌸', name: 'Blossom', color: '#F4AFC9' },
      { emoji: '🌻', name: 'Sunflower', color: '#78B85C' },
      { emoji: '🍀', name: 'Clover', color: '#5DB56B' },
      { emoji: '🌵', name: 'Cactus', color: '#E3C27A' },
      { emoji: '🍄', name: 'Mushroom', color: '#9BC98A' },
      { emoji: '🌊', name: 'Wave', color: '#3E9FD6' },
      { emoji: '🌋', name: 'Volcano', color: '#B4553F' },
      { emoji: '💎', name: 'Diamond', color: '#8FB4E6' },
      { emoji: '🎈', name: 'Balloon', color: '#F1C350' },
      { emoji: '🎵', name: 'Music', color: '#E07AAE' },
      { emoji: '💖', name: 'Heart', color: '#F59AB4' },
    ],
  },
];

/** Every buddy, in picker order. */
export const AvatarBuddies = AvatarBuddyGroups.flatMap((g) => g.buddies);

const byColor = new Map<string, AvatarBuddy>(AvatarBuddies.map((b) => [b.color.toLowerCase(), b]));

/** The buddy for a saved avatar color, or undefined for a plain color. */
export function buddyFor(color: string): AvatarBuddy | undefined {
  return byColor.get(color.toLowerCase());
}
