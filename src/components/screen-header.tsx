import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, Fonts, Spacing } from '@/constants/theme';

type Props = {
  title: string;
  subtitle?: string;
  /** Defaults to going back, or Home when there is nothing to go back to. */
  onBack?: () => void;
  backLabel?: string;
  icon?: string;
};

export function ScreenHeader({ title, subtitle, onBack, backLabel = 'Back', icon = '‹' }: Props) {
  const router = useRouter();
  const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/home')));
  return (
    <View style={styles.bar}>
      <Pressable
        onPress={back}
        accessibilityRole="button"
        accessibilityLabel={backLabel}
        hitSlop={10}
        style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
        <Text style={styles.backText}>{icon}</Text>
      </Pressable>
      <View style={styles.titles}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  pressed: {
    backgroundColor: Colors.surfaceStrong,
  },
  backText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 26,
    lineHeight: 28,
    color: Colors.text,
    marginTop: -2,
  },
  titles: {
    flex: 1,
  },
  title: {
    fontFamily: Fonts.display,
    fontSize: 26,
    color: Colors.text,
  },
  subtitle: {
    fontFamily: Fonts.body,
    fontSize: 13,
    color: Colors.textMuted,
  },
});
