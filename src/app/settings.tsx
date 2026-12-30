import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Share, StyleSheet, Switch, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { EmoteFigure } from '@/components/emote-figure';
import { ScreenBackground } from '@/components/screen-background';
import { ScreenHeader } from '@/components/screen-header';
import { UpdateCard, type UpdateStep } from '@/components/update-card';
import { APP_NAME, Colors, Fonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { getMyEmotes } from '@/lib/emote-prefs';
import { getProfile } from '@/lib/profile';
import { setSoundsOn, soundsOn } from '@/lib/sounds';
import {
  canUpdateInApp,
  checkForUpdate,
  currentBuild,
  currentVersion,
  inExpoGo,
  LATEST_APK_URL,
  openInstaller,
  startUpdateDownload,
  UpdateError,
  WEB_URL,
  type UpdateFailure,
  type UpdateInfo,
} from '@/lib/updates';

/** Result of the last "Check for updates", shown under the update card. */
type Status = 'idle' | 'checking' | 'upToDate' | 'error';

const FAILURE_MESSAGES: Record<Exclude<UpdateFailure, 'cancelled'>, string> = {
  stalled: 'The download stopped. Check your internet and try again.',
  network: 'Check your internet and try again.',
  mismatch: 'The download was not the real update, so it was deleted for your safety. Try again.',
  unverified: 'This update cannot be checked, so it was not installed. Use the browser instead.',
};

export default function SettingsScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState(getProfile);
  const [emotes, setEmotes] = useState(getMyEmotes);
  // Show the new name, avatar and emotes after editing them.
  useFocusEffect(
    useCallback(() => {
      setProfile(getProfile());
      setEmotes(getMyEmotes());
    }, []),
  );

  const [sounds, setSounds] = useState(soundsOn);
  const [status, setStatus] = useState<Status>('idle');
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const [step, setStep] = useState<UpdateStep>({ step: 'ready' });
  const cancelDownload = useRef<(() => void) | null>(null);
  const version = currentVersion();
  const build = currentBuild();

  // Look for an update quietly when Settings opens; the card appears if there is one.
  useEffect(() => {
    if (!canUpdateInApp) return;
    let alive = true;
    checkForUpdate()
      .then((found) => {
        if (alive && found) setUpdate(found);
      })
      .catch(() => {});
    return () => {
      alive = false;
      cancelDownload.current?.();
    };
  }, []);

  async function runCheck() {
    setStatus('checking');
    try {
      const found = await checkForUpdate();
      setUpdate(found);
      setStep({ step: 'ready' });
      setStatus(found ? 'idle' : 'upToDate');
    } catch {
      setStatus('error');
    }
  }

  /** Downloads the update inside the card, then opens Android's Update screen. */
  async function startDownload(found: UpdateInfo) {
    if (inExpoGo) {
      // Expo Go cannot install apps, so hand the link to the browser.
      openInBrowser(found.apkUrl);
      return;
    }
    setStep({ step: 'downloading', progress: 0 });
    const download = startUpdateDownload(found, (progress) => setStep({ step: 'downloading', progress }));
    cancelDownload.current = download.cancel;
    try {
      const fileUri = await download.done;
      setStep({ step: 'downloaded', fileUri });
      install(fileUri);
    } catch (e) {
      const reason = e instanceof UpdateError ? e.reason : 'network';
      setStep(reason === 'cancelled' ? { step: 'ready' } : { step: 'failed', message: FAILURE_MESSAGES[reason] });
    } finally {
      cancelDownload.current = null;
    }
  }

  function install(fileUri: string) {
    openInstaller(fileUri).catch(() => setStep({ step: 'failed', message: 'Could not open the installer.' }));
  }

  function openInBrowser(url: string) {
    Linking.openURL(url).catch(() => setStep({ step: 'failed', message: 'Could not open the browser.' }));
  }

  function shareApp() {
    Share.share({
      message: `Play ${APP_NAME} with me!
Android app: ${LATEST_APK_URL}
iPhone or any browser: ${WEB_URL}`,
    }).catch(() => {});
  }

  const busy = status === 'checking' || step.step === 'downloading';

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
                accessibilityLabel="Edit your name and avatar"
                style={({ pressed }) => [styles.profileRow, pressed && styles.linkPressed]}
              >
                <Avatar name={profile.name} color={profile.avatarColor} photo={profile.photo?.url} size={52} />
                <View style={styles.profileText}>
                  <Text style={styles.profileName} numberOfLines={1}>
                    {profile.name}
                  </Text>
                  <Text style={styles.profileHint}>Change your name and avatar</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            </Animated.View>
          ) : null}

          <Animated.View entering={FadeInDown.delay(30).duration(400)} style={styles.panel}>
            <Text style={styles.panelTitle}>Emotes</Text>
            <Pressable
              onPress={() => router.push('/emotes')}
              accessibilityRole="button"
              accessibilityLabel="Choose your emotes"
              style={({ pressed }) => [styles.profileRow, pressed && styles.linkPressed]}>
              <View style={styles.emoteBadge}>
                {emotes[0] ? <EmoteFigure emote={emotes[0]} size={44} playing={false} /> : null}
              </View>
              <View style={styles.profileText}>
                <Text style={styles.profileName} numberOfLines={1}>
                  My emotes
                </Text>
                <Text style={styles.profileHint}>
                  {emotes.length} picked · Choose the ones you send in games
                </Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(60).duration(400)} style={styles.panel}>
            <View style={styles.soundRow}>
              <View style={styles.profileText}>
                <Text style={styles.panelTitle}>Sounds</Text>
                <Text style={styles.profileHint}>Say &quot;UNO!&quot; out loud when a player has one card left.</Text>
              </View>
              <Switch
                value={sounds}
                onValueChange={(on) => {
                  setSounds(on);
                  setSoundsOn(on);
                }}
                accessibilityLabel="Sounds"
                trackColor={{ false: 'rgba(255,255,255,0.2)', true: Colors.card.yellow }}
                thumbColor={Colors.cream}
              />
            </View>
          </Animated.View>

          {canUpdateInApp ? (
            <Animated.View entering={FadeInDown.delay(120).duration(400)} style={styles.panel}>
              <Text style={styles.panelTitle}>App updates</Text>

              {update ? (
                <UpdateCard
                  update={update}
                  state={step}
                  onUpdate={() => startDownload(update)}
                  onNotNow={() => setUpdate(null)}
                  onCancel={() => cancelDownload.current?.()}
                  onInstall={install}
                  onBrowser={() => openInBrowser(update.apkUrl)}
                />
              ) : null}

              {status === 'upToDate' ? (
                <Animated.View entering={FadeIn} style={styles.statusRow}>
                  <View style={styles.okDot}>
                    <Text style={styles.okTick}>✓</Text>
                  </View>
                  <Text style={styles.body}>You have the latest version.</Text>
                </Animated.View>
              ) : null}
              {status === 'error' ? (
                <Text style={styles.error}>Could not check for updates. Check your internet and try again.</Text>
              ) : null}

              <View style={styles.versionRow}>
                <Text style={styles.versionLabel}>
                  Version {version}
                  {build ? ` (build ${build})` : ''}
                </Text>
                <Pressable
                  onPress={runCheck}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: busy }}
                  style={({ pressed }) => [
                    styles.checkBtn,
                    pressed && styles.checkBtnPressed,
                    busy && styles.checkBtnOff,
                  ]}
                >
                  {status === 'checking' ? <ActivityIndicator size="small" color={Colors.card.yellow} /> : null}
                  <Text style={styles.checkBtnText}>{status === 'checking' ? 'Checking…' : 'Check for updates'}</Text>
                </Pressable>
              </View>
              {inExpoGo ? (
                <Text style={styles.hint}>You are testing in Expo Go, so updates only install in the real app.</Text>
              ) : null}
            </Animated.View>
          ) : null}

          <Animated.View entering={FadeInDown.delay(220).duration(400)} style={styles.panel}>
            <Text style={styles.panelTitle}>Invite friends</Text>
            <Text style={styles.body}>
              Send friends the links: the Android app, or the website for iPhones and computers.
            </Text>
            <Pressable
              onPress={shareApp}
              accessibilityRole="button"
              accessibilityLabel="Share the download link"
              style={({ pressed }) => [styles.linkBox, pressed && styles.linkPressed]}
            >
              <Text style={styles.linkText} numberOfLines={1} ellipsizeMode="middle">
                {LATEST_APK_URL.replace('https://', '')}
              </Text>
              <Text style={styles.linkAction}>Share</Text>
            </Pressable>
            <Pressable
              onPress={shareApp}
              accessibilityRole="button"
              accessibilityLabel="Share the website link"
              style={({ pressed }) => [styles.linkBox, pressed && styles.linkPressed]}
            >
              <Text style={styles.linkText} numberOfLines={1} ellipsizeMode="middle">
                {WEB_URL.replace('https://', '')}
              </Text>
              <Text style={styles.linkAction}>Share</Text>
            </Pressable>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(320).duration(400)} style={styles.brandCard}>
            <Image source={require('../../assets/images/splash-icon.png')} style={styles.logo} contentFit="contain" />
            <Text style={styles.appName}>{APP_NAME}</Text>
            <Text style={styles.versionLabel}>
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
  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md - 2,
    padding: Spacing.sm + 2,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  emoteBadge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: Colors.card.yellow,
    backgroundColor: '#0D0B1F',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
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
  body: {
    flexShrink: 1,
    fontFamily: Fonts.body,
    fontSize: 15,
    lineHeight: 21,
    color: Colors.textMuted,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  okDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.card.green,
  },
  okTick: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    color: Colors.ink,
  },
  versionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  versionLabel: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    color: Colors.textMuted,
  },
  checkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: Colors.line,
  },
  checkBtnPressed: {
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  checkBtnOff: {
    opacity: 0.5,
  },
  checkBtnText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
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
