import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { buddyFor } from '@/constants/avatar-buddies';
import { Fonts } from '@/constants/theme';
import { usePlayerPhoto } from '@/lib/avatar-photo';

type Props = {
  name: string;
  color: string;
  size?: number;
  /** Your own photo's URL (from your profile). Wins over a looked-up one. */
  photo?: string | null;
  /** Another player's user id, to show the photo they uploaded. */
  userId?: string;
  /** No border of its own, for places that draw their own ring around it. */
  bare?: boolean;
};

/** Round avatar: the player's photo, else a cute buddy, else their initial on their color. */
export function Avatar({ name, color, size = 48, photo, userId, bare }: Props) {
  const theirs = usePlayerPhoto(photo ? undefined : userId);
  const url = photo || theirs;
  const buddy = buddyFor(color);
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  return (
    <View
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
        // With a photo, the ring around it shows the player's color.
        url ? { borderColor: color } : null,
        bare ? styles.bare : null,
      ]}>
      {url ? (
        <Image
          source={{ uri: url }}
          style={[styles.photo, { borderRadius: size / 2 }]}
          contentFit="cover"
          cachePolicy="disk"
          transition={150}
          accessibilityLabel={`${name}'s photo`}
        />
      ) : buddy ? (
        <Text
          style={[styles.buddy, { fontSize: size * 0.56, lineHeight: size * 0.72 }]}
          accessibilityLabel={buddy.name}>
          {buddy.emoji}
        </Text>
      ) : (
        <Text style={[styles.initial, { fontSize: size * 0.48 }]}>{initial}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.85)',
    overflow: 'hidden',
  },
  bare: {
    borderWidth: 0,
  },
  photo: {
    ...StyleSheet.absoluteFill,
  },
  buddy: {
    textAlign: 'center',
    includeFontPadding: false,
  },
  initial: {
    fontFamily: Fonts.display,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.25)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 0,
  },
});
