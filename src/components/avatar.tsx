import { StyleSheet, Text, View } from 'react-native';

import { buddyFor } from '@/constants/avatar-buddies';
import { Fonts } from '@/constants/theme';

type Props = {
  name: string;
  color: string;
  size?: number;
};

/** Round avatar: a cute buddy if the player picked one, otherwise their initial on their color. */
export function Avatar({ name, color, size = 48 }: Props) {
  const buddy = buddyFor(color);
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  return (
    <View
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: color },
      ]}>
      {buddy ? (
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
