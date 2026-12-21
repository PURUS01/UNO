// The game's name, shown on the splash, welcome and home screens and in invites.
// UNO is a Mattel trademark: fine for private play, rename before publishing to a store.
export const APP_NAME = 'UNO';

export const Colors = {
  bgTop: '#2A2458',
  bgBottom: '#120F26',
  surface: 'rgba(255,255,255,0.07)',
  surfaceStrong: 'rgba(255,255,255,0.12)',
  line: 'rgba(255,255,255,0.14)',
  text: '#F4F1FB',
  textMuted: '#A9A3C9',
  cream: '#FBF6EC',
  ink: '#1C1B22',
  error: '#FF8A80',
  card: {
    red: '#E4433B',
    yellow: '#F3B62C',
    green: '#2FA56C',
    blue: '#2F7EE3',
    wild: '#1C1B22',
  },
} as const;

export type CardColor = keyof typeof Colors.card;

export const AvatarColors = [
  '#E4433B',
  '#F3B62C',
  '#2FA56C',
  '#2F7EE3',
  '#9B5DE5',
  '#F15BB5',
] as const;

/**
 * Every avatar color offered in the "More colors" picker (the quick ones first). All are
 * deep enough for the white initial on the avatar to stay readable.
 */
export const AllAvatarColors = [
  ...AvatarColors,
  // reds and oranges
  '#C62828', '#FF5722', '#E8590C', '#D9480F', '#B85C00',
  // yellows and browns
  '#D4A017', '#B08900', '#8D6E63', '#6D4C41', '#A1887F',
  // greens
  '#43A047', '#2E7D32', '#7CB342', '#00897B', '#00695C',
  // blues
  '#039BE5', '#1E88E5', '#1565C0', '#3949AB', '#283593',
  // purples and pinks
  '#7E57C2', '#5E35B1', '#AB47BC', '#8E24AA', '#D81B60', '#EC407A',
  // greys
  '#546E7A', '#37474F', '#757575', '#212121',
] as const;

export const Fonts = {
  display: 'LilitaOne_400Regular',
  body: 'Nunito_600SemiBold',
  bodyBold: 'Nunito_800ExtraBold',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const MaxContentWidth = 480;
