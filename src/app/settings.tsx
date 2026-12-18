import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenBackground } from '@/components/screen-background';
import { ScreenHeader } from '@/components/screen-header';
import { APP_NAME, Colors, Fonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { getProfile } from '@/lib/profile';
import {
  checkForUpdate,
  currentBuild,
  currentVersion,
  downloadUpdate,
  formatSize,
  inExpoGo,
  LATEST_APK_URL,
  openInstaller,
  type UpdateInfo,
} from '@/lib/updates';

type Check =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'upToDate' }
  | { state: 'available'; update: UpdateInfo }
  | { state: 'error'; message: string };

/** Getting the update into the app once one is found. */
type Download =
  | { step: 'idle' }
  | { step: 'downloading'; progress: number }
  | { step: 'downloaded'; fileUri: string }
  | { step: 'failed'; message: string };

export default function SettingsScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState(getProfile);
  // Show the new name and color after editing them.
  useFocusEffect(useCallback(() => setProfile(getProfile()), []));
  const [check, setCheck] = useState<Check>({ state: 'idle' });
  const [download, setDownload] = useState<Download>({ step: 'idle' });
  const version = currentVersion();
  const build = currentBuild();

  async function runCheck() {
    setCheck({ state: 'checking' });
    setDownload({ step: 'idle' });
    try {
      const update = await checkForUpdate();
      setCheck(update ? { state: 'available', update } : { state: 'upToDate' });
    } catch (e) {
      setCheck({ state: 'error', message: (e as Error).message || 'Something went wrong. Try again.' });
    }
  }

  /** Downloads the update here, with progress, then opens Android's Update screen. */
  async function startDownload(url: string) {
    if (inExpoGo) {
      // Expo Go cannot install apps, so hand the link to the browser.
      openInBrowser(url);
      return;
    }
    setDownload({ step: 'downloading', progress: 0 });
    let fileUri: string;
    try {
      fileUri = await downloadUpdate(url, (progress) => setDownload({ step: 'downloading', progress }));
    } catch {
      setDownload({ step: 'failed', message: 'The download did not finish. Check your internet and try again.' });
      return;
    }
    setDownload({ step: 'downloaded', fileUri });
    install(fileUri);
  }

  function install(fileUri: string) {
    openInstaller(fileUri).catch(() =>
      setDownload({ step: 'failed', message: 'Could not open the installer. Try again.' }),
    );
  }

  function openInBrowser(url: string) {
    Linking.openURL(url).catch(() =>
      setDownload({ step: 'failed', message: 'Could not open the download. Try again.' }),
    );
  }

  function shareApp() {
    Share.share({ message: `Play ${APP_NAME} with me! Download the app here: ${LATEST_APK_URL}` }).catch(() => {});
  }

  return (
    <ScreenBackground>
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="Settings" />
        <ScrollView contentContainerStyle={styles.column} showsVerticalScrollIndicator={false}>
          {profile ? (
            <Animated.View entering={FadeInDown.duration(400)} style={styles.panel}>
              <Text style={styles.panelTitle}>Profile</Text>
              <Pressable
                onPress={() => router.push('/welcome')}
                accessibilityRole="button"
                accessibilityLabel="Edit your name and color"
                style={({ pressed }) => [styles.profileRow, pressed && styles.linkPressed]}>
                <Avatar name={profile.name} color={profile.avatarColor} size={52} />
                <View style={styles.profileText}>
                  <Text style={styles.profileName} numberOfLines={1}>
                    {profile.name}
                  </Text>
                  <Text style={styles.profileHint}>Change your name and color</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            </Animated.View>
          ) : null}

          <Animated.View entering={FadeInDown.delay(120).duration(400)} style={styles.panel}>
            <View style={styles.panelHead}>
              <Text style={styles.panelTitle}>App updates</Text>
              <View style={styles.versionPill}>
                <Text style={styles.versionText}>
                  v{version}
                  {build ? ` · build ${build}` : ''}
                </Text>
              </View>
            </View>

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
                  <View style={styles.availableText}>
                    <Text style={styles.availableTitle}>Version {check.update.version} is ready</Text>
                    {check.update.sizeBytes ? (
                      <Text style={styles.sizeText}>Update size: {formatSize(check.update.sizeBytes)}</Text>
                    ) : null}
                  </View>
                </View>
                {check.update.notes ? (
                  <View style={styles.notes}>
                    <Text style={styles.notesLabel}>What&apos;s new</Text>
                    <Text style={styles.notesText}>{check.update.notes}</Text>
                  </View>
                ) : null}
                {download.step === 'idle' ? (
                  <>
                    <PrimaryButton title="Download and install" onPress={() => startDownload(check.update.apkUrl)} />
                    <Text style={styles.hint}>Your name and settings stay as they are.</Text>
                  </>
                ) : null}

                {download.step === 'downloading' ? (
                  <View style={styles.progressBlock} accessibilityLiveRegion="polite">
                    <View style={styles.progressRow}>
                      <Text style={styles.progressLabel}>Downloading update…</Text>
                      <Text style={styles.progressPercent}>{Math.round(download.progress * 100)}%</Text>
                    </View>
                    <View
                      style={styles.progressTrack}
                      accessibilityRole="progressbar"
                      accessibilityValue={{ min: 0, max: 100, now: Math.round(download.progress * 100) }}>
                      <View style={[styles.progressFill, { width: `${Math.max(3, download.progress * 100)}%` }]} />
                    </View>
                    <Text style={styles.hint}>Keep the app open until it finishes.</Text>
                  </View>
                ) : null}

                {download.step === 'downloaded' ? (
                  <Animated.View entering={FadeIn} style={styles.available}>
                    <Text style={styles.body}>
                      Downloaded. Tap Update on the next screen to finish. The app restarts on the new version.
                    </Text>
                    <PrimaryButton title="Install update" onPress={() => install(download.fileUri)} />
                    <Text style={styles.hint}>
                      The first time, Android may ask you to allow installs from {APP_NAME}. Turn it on, then come back.
                    </Text>
                  </Animated.View>
                ) : null}

                {download.step === 'failed' ? (
                  <Animated.View entering={FadeIn} style={styles.available}>
                    <Text style={styles.error}>{download.message}</Text>
                    <PrimaryButton title="Try again" onPress={() => startDownload(check.update.apkUrl)} />
                    <Pressable
                      onPress={() => openInBrowser(check.update.apkUrl)}
                      accessibilityRole="button"
                      hitSlop={8}
                      style={styles.altLink}>
                      <Text style={styles.altLinkText}>Download in the browser instead</Text>
                    </Pressable>
                  </Animated.View>
                ) : null}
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

          <Animated.View entering={FadeInDown.delay(320).duration(400)} style={styles.brandCard}>
            <Image source={require('../../assets/images/splash-icon.png')} style={styles.logo} contentFit="contain" />
            <Text style={styles.appName}>{APP_NAME}</Text>
            <Text style={styles.versionText}>
              Version {version}
              {build ? ` (build ${build})` : ''}
            </Text>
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
    paddingVertical: Spacing.md,
    gap: 2,
    opacity: 0.85,
  },
  logo: {
    width: 72,
    height: 72,
  },
  appName: {
    fontFamily: Fonts.display,
    fontSize: 24,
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
  panelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md - 2,
    padding: Spacing.sm + 2,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  profileText: {
    flex: 1,
    gap: 2,
  },
  profileName: {
    fontFamily: Fonts.display,
    fontSize: 22,
    color: Colors.text,
  },
  profileHint: {
    fontFamily: Fonts.body,
    fontSize: 13,
    color: Colors.textMuted,
  },
  chevron: {
    fontFamily: Fonts.bodyBold,
    fontSize: 28,
    color: Colors.textMuted,
    paddingHorizontal: 6,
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
  availableText: {
    flexShrink: 1,
    gap: 2,
  },
  sizeText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.textMuted,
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
  progressBlock: {
    gap: Spacing.sm,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  progressLabel: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    color: Colors.text,
  },
  progressPercent: {
    fontFamily: Fonts.display,
    fontSize: 18,
    color: Colors.card.yellow,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  progressFill: {
    height: '100%',
    borderRadius: 6,
    backgroundColor: Colors.card.yellow,
  },
  altLink: {
    alignSelf: 'center',
    paddingVertical: 4,
  },
  altLinkText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.textMuted,
    textDecorationLine: 'underline',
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
