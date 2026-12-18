import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/primary-button';
import { ScreenBackground } from '@/components/screen-background';
import { ScreenHeader } from '@/components/screen-header';
import { APP_NAME, Colors, Fonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { checkForUpdate, currentBuild, currentVersion, inExpoGo, LATEST_APK_URL, type UpdateInfo } from '@/lib/updates';

type Check =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'upToDate' }
  | { state: 'available'; update: UpdateInfo }
  | { state: 'error'; message: string };

export default function AboutScreen() {
  const [check, setCheck] = useState<Check>({ state: 'idle' });
  const version = currentVersion();
  const build = currentBuild();

  async function runCheck() {
    setCheck({ state: 'checking' });
    try {
      const update = await checkForUpdate();
      setCheck(update ? { state: 'available', update } : { state: 'upToDate' });
    } catch (e) {
      setCheck({ state: 'error', message: (e as Error).message || 'Something went wrong. Try again.' });
    }
  }

  function download(url: string) {
    Linking.openURL(url).catch(() =>
      setCheck({ state: 'error', message: 'Could not open the download. Try again.' }),
    );
  }

  function shareApp() {
    Share.share({ message: `Play ${APP_NAME} with me! Download the app here: ${LATEST_APK_URL}` }).catch(() => {});
  }

  return (
    <ScreenBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="App info" />
        <ScrollView contentContainerStyle={styles.column} showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeInDown.duration(400)} style={styles.brandCard}>
            <Image source={require('../../assets/images/splash-icon.png')} style={styles.logo} contentFit="contain" />
            <Text style={styles.appName}>{APP_NAME}</Text>
            <View style={styles.versionPill}>
              <Text style={styles.versionText}>
                Version {version}
                {build ? ` (build ${build})` : ''}
              </Text>
            </View>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(120).duration(400)} style={styles.panel}>
            <Text style={styles.panelTitle}>Updates</Text>

            {check.state === 'idle' ? (
              <Text style={styles.body}>See if a newer version of the app is ready to download.</Text>
            ) : null}
            {check.state === 'checking' ? (
              <View style={styles.row}>
                <ActivityIndicator color={Colors.card.yellow} />
                <Text style={styles.body}>Checking for updates…</Text>
              </View>
            ) : null}
            {check.state === 'upToDate' ? (
              <Animated.View entering={FadeIn} style={styles.row}>
                <View style={[styles.badge, { backgroundColor: Colors.card.green }]}>
                  <Text style={styles.badgeText}>✓</Text>
                </View>
                <Text style={styles.body}>You have the latest version.</Text>
              </Animated.View>
            ) : null}
            {check.state === 'error' ? (
              <Animated.View entering={FadeIn}>
                <Text style={styles.error}>{check.message}</Text>
              </Animated.View>
            ) : null}
            {check.state === 'available' ? (
              <Animated.View entering={FadeIn} style={styles.available}>
                <View style={styles.row}>
                  <View style={[styles.badge, { backgroundColor: Colors.card.yellow }]}>
                    <Text style={styles.badgeText}>↑</Text>
                  </View>
                  <Text style={styles.availableTitle}>Version {check.update.version} is ready</Text>
                </View>
                {check.update.notes ? (
                  <View style={styles.notes}>
                    <Text style={styles.notesLabel}>What&apos;s new</Text>
                    <Text style={styles.notesText}>{check.update.notes}</Text>
                  </View>
                ) : null}
                <PrimaryButton title="Download update" onPress={() => download(check.update.apkUrl)} />
                <Text style={styles.hint}>
                  When the download finishes, open it and tap Update. Your name and settings stay as they are.
                </Text>
              </Animated.View>
            ) : null}

            {check.state !== 'available' ? (
              <PrimaryButton
                title={check.state === 'checking' ? 'Checking…' : 'Check for updates'}
                onPress={runCheck}
                disabled={check.state === 'checking'}
                variant={check.state === 'idle' ? 'primary' : 'ghost'}
              />
            ) : null}
            {inExpoGo ? (
              <Text style={styles.hint}>You are testing in Expo Go, so updates only show in the installed app.</Text>
            ) : null}
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(220).duration(400)} style={styles.panel}>
            <Text style={styles.panelTitle}>Invite friends</Text>
            <Text style={styles.body}>Send friends the download link so they can install the app and join your room.</Text>
            <Pressable
              onPress={shareApp}
              accessibilityRole="button"
              accessibilityLabel="Share the download link"
              style={({ pressed }) => [styles.linkBox, pressed && styles.linkPressed]}>
              <Text style={styles.linkText} numberOfLines={1} ellipsizeMode="middle">
                {LATEST_APK_URL.replace('https://', '')}
              </Text>
              <Text style={styles.linkAction}>Share</Text>
            </Pressable>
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
  brandCard: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
    gap: Spacing.sm,
  },
  logo: {
    width: 150,
    height: 150,
  },
  appName: {
    fontFamily: Fonts.display,
    fontSize: 44,
    color: Colors.text,
  },
  versionPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Colors.surfaceStrong,
  },
  versionText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.textMuted,
  },
  panel: {
    gap: Spacing.md - 4,
    padding: Spacing.md + 2,
    borderRadius: 22,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  panelTitle: {
    fontFamily: Fonts.display,
    fontSize: 22,
    color: Colors.text,
  },
  body: {
    flexShrink: 1,
    fontFamily: Fonts.body,
    fontSize: 15,
    lineHeight: 21,
    color: Colors.textMuted,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  badge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 15,
    color: Colors.ink,
  },
  available: {
    gap: Spacing.md - 4,
  },
  availableTitle: {
    flexShrink: 1,
    fontFamily: Fonts.display,
    fontSize: 20,
    color: Colors.text,
  },
  notes: {
    gap: 4,
    padding: Spacing.md - 4,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  notesLabel: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: Colors.card.yellow,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  notesText: {
    fontFamily: Fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.text,
  },
  hint: {
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  error: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    color: Colors.error,
  },
  linkBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  linkPressed: {
    backgroundColor: 'rgba(0,0,0,0.32)',
  },
  linkText: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: 13,
    color: Colors.text,
  },
  linkAction: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.card.yellow,
  },
});
