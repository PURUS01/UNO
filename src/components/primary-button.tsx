import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';

import { Colors, Fonts } from '@/constants/theme';

type Props = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'ghost';
  /** Smaller button for rows of several actions (e.g. under the game table). */
  compact?: boolean;
  style?: ViewStyle;
};

export function PrimaryButton({ title, onPress, disabled, variant = 'primary', compact, style }: Props) {
  const ghost = variant === 'ghost';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        compact && styles.compact,
        ghost ? styles.ghost : styles.primary,
        compact && !ghost && styles.primaryCompact,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}>
      {/* One line that shrinks to fit, so long labels never spill out of narrow buttons. */}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
        style={[styles.label, ghost && styles.ghostLabel, compact && styles.compactLabel]}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  compact: {
    height: 46,
    borderRadius: 14,
    paddingHorizontal: 8,
  },
  primary: {
    backgroundColor: Colors.card.yellow,
    boxShadow: '0 6px 0 #B9831A',
  },
  primaryCompact: {
    boxShadow: '0 4px 0 #B9831A',
  },
  ghost: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  pressed: {
    transform: [{ translateY: 3 }, { scale: 0.99 }],
  },
  disabled: {
    opacity: 0.4,
  },
  label: {
    fontFamily: Fonts.display,
    fontSize: 22,
    letterSpacing: 0.5,
    color: '#2A1D00',
  },
  ghostLabel: {
    color: Colors.text,
    fontSize: 19,
  },
  compactLabel: {
    fontSize: 17,
    letterSpacing: 0.2,
  },
});
