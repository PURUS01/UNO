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
