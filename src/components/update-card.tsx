import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { APP_NAME, Colors, Fonts, Spacing } from '@/constants/theme';
import { formatSize, type UpdateInfo } from '@/lib/updates';

/** Where the update is, from "found" to "ready to install". */
export type UpdateStep =
  | { step: 'ready' }
  | { step: 'downloading'; progress: number }
  | { step: 'downloaded'; fileUri: string }
  | { step: 'failed'; message: string };

type Props = {
  update: UpdateInfo;
  state: UpdateStep;
  onUpdate: () => void;
  onNotNow: () => void;
  onCancel: () => void;
  onInstall: (fileUri: string) => void;
  onBrowser: () => void;
};

function TextButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      hitSlop={8}
      style={({ pressed }) => [styles.textBtn, pressed && styles.pressed]}>
      <Text style={styles.textBtnLabel}>{title}</Text>
    </Pressable>
  );
}

function PillButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.pill, pressed && styles.pillPressed]}>
      <Text style={styles.pillLabel}>{title}</Text>
    </Pressable>
  );
}

/** "UNO 1.0.3 is ready · 28 MB · Not now / Update", then the download right inside it. */
export function UpdateCard({ update, state, onUpdate, onNotNow, onCancel, onInstall, onBrowser }: Props) {
  const name = `${APP_NAME} ${update.version}`;
  const size = update.sizeBytes ? formatSize(update.sizeBytes) : null;

  return (
    <Animated.View entering={FadeIn.duration(250)} style={styles.card}>
      {state.step === 'ready' ? (
        <>
          <Text style={styles.title}>{name} is ready</Text>
          {size ? <Text style={styles.meta}>{size}</Text> : null}
          {update.notes ? (
            <Text style={styles.notes} numberOfLines={3}>
              {update.notes}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <TextButton title="Not now" onPress={onNotNow} />
            <PillButton title="Update" onPress={onUpdate} />
          </View>
        </>
      ) : null}

      {state.step === 'downloading' ? (
        <>
          <Text style={styles.title}>Downloading {name}</Text>
          <View style={styles.progressRow}>
            <View
              style={styles.track}
              accessibilityRole="progressbar"
              accessibilityLabel={`Downloading ${name}`}
              accessibilityValue={{ min: 0, max: 100, now: Math.round(state.progress * 100) }}>
              <View style={[styles.fill, { width: `${Math.max(4, state.progress * 100)}%` }]} />
            </View>
            <Text style={styles.percent}>{Math.round(state.progress * 100)}%</Text>
            <TextButton title="Cancel" onPress={onCancel} />
          </View>
        </>
      ) : null}

      {state.step === 'downloaded' ? (
        <>
          <Text style={styles.title}>{name} is downloaded</Text>
          <Text style={styles.meta}>
            Tap Update on the next screen. The first time, Android may ask you to allow installs from {APP_NAME}.
          </Text>
          <View style={styles.actions}>
            <TextButton title="Not now" onPress={onNotNow} />
            <PillButton title="Install" onPress={() => onInstall(state.fileUri)} />
          </View>
        </>
      ) : null}

      {state.step === 'failed' ? (
        <>
          <Text style={styles.title}>{name} did not download</Text>
          <Text style={styles.error}>{state.message}</Text>
          <View style={styles.actions}>
            <TextButton title="Use browser" onPress={onBrowser} />
            <PillButton title="Try again" onPress={onUpdate} />
          </View>
        </>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 4,
    paddingTop: Spacing.md - 2,
    paddingBottom: Spacing.md - 4,
    paddingHorizontal: Spacing.md,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(243,182,44,0.35)',
  },
  title: {
    fontFamily: Fonts.bodyBold,
    fontSize: 16,
    color: Colors.text,
  },
  meta: {
    fontFamily: Fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textMuted,
  },
  notes: {
    marginTop: 4,
    fontFamily: Fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.text,
  },
  error: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.error,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  textBtn: {
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  textBtnLabel: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    color: Colors.card.yellow,
  },
  pressed: {
    opacity: 0.6,
  },
  pill: {
    paddingVertical: 11,
    paddingHorizontal: 24,
    borderRadius: 999,
    backgroundColor: Colors.card.yellow,
  },
  pillPressed: {
    transform: [{ scale: 0.97 }],
    opacity: 0.9,
  },
  pillLabel: {
    fontFamily: Fonts.display,
    fontSize: 17,
    color: '#2A1D00',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
    marginTop: Spacing.sm,
  },
  track: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  fill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: Colors.card.yellow,
  },
  percent: {
    minWidth: 36,
    textAlign: 'right',
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
});
