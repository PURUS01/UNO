import { ScrollView, StyleSheet } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmotePicker } from '@/components/emote-picker';
import { ScreenBackground } from '@/components/screen-background';
import { ScreenHeader } from '@/components/screen-header';
import { Colors, MaxContentWidth, Spacing } from '@/constants/theme';

/** Pick the emotes for your in-game emote wheel (opened from Settings). */
export default function EmotesScreen() {
  return (
    <ScreenBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Emotes" />
        <ScrollView contentContainerStyle={styles.column} showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeInDown.duration(400)} style={styles.panel}>
            <EmotePicker />
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    paddingHorizontal: Spacing.md,
  },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  panel: {
    gap: Spacing.md - 4,
    padding: Spacing.md + 2,
    borderRadius: 22,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
});
