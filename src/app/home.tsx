import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Avatar } from '@/components/avatar';
import { CardFan } from '@/components/card-fan';
import { Glow } from '@/components/glow';
import { ScreenBackground } from '@/components/screen-background';
import { APP_NAME, Colors, Fonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { useOnlinePlayers } from '@/lib/online-players';
import { getProfile } from '@/lib/profile';

/* ---------- small line icons ---------- */

const ICONS = {
  plus: 'M12 5v14M5 12h14',
  join: 'M10 17l5-5-5-5M15 12H3M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5',
  book: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z',
  chevron: 'M9 6l6 6-6 6',
  settings:
    'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
} as const;

function Icon({ name, color, size = 22 }: { name: keyof typeof ICONS; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={ICONS[name]} stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/* ---------- profile card ---------- */

function greetingNow(): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  return 'Good evening';
}

function RoundButton({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof ICONS;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.roundBtn, pressed && styles.roundBtnPressed]}>
      <Icon name={icon} color={Colors.text} size={21} />
    </Pressable>
  );
}

function ProfileCard({
  name,
  color,
  photo,
  onSettings,
}: {
  name: string;
  color: string;
  photo?: string | null;
  onSettings: () => void;
}) {
  return (
    <LinearGradient
      // The player's own color tints the card.
      colors={[`${color}55`, `${color}14`, 'rgba(255,255,255,0.04)']}
      locations={[0, 0.45, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.profile, { borderColor: `${color}66` }]}>
      <View>
        <View style={[styles.avatarRing, { borderColor: color }]}>
          <Avatar name={name} color={color} photo={photo} size={50} bare />
        </View>
        <View style={styles.onlineDot} />
      </View>
      <View style={styles.greeting}>
        <Text style={styles.hello}>{greetingNow()},</Text>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <View style={styles.statusRow}>
          <View style={styles.statusDot} />
          <Text style={styles.statusText}>Ready to play</Text>
        </View>
      </View>
      <RoundButton icon="settings" label="Settings: your profile and app updates" onPress={onSettings} />
    </LinearGradient>
  );
}

/* ---------- menu tiles ---------- */

function CreateTile({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Create room"
      accessibilityHint="Pick the rules and invite your friends"
      style={({ pressed }) => [styles.createWrap, pressed && styles.pressed]}>
      <LinearGradient colors={['#FFD35C', '#F3A51E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.create}>
        <View style={styles.createIcon}>
          <Icon name="plus" color="#2A1D00" size={26} />
        </View>
        <View style={styles.tileText}>
          <Text style={styles.createTitle}>Create room</Text>
          <Text style={styles.createSub}>Pick the rules and invite your friends</Text>
        </View>
        <Icon name="chevron" color="#5A3D00" />
      </LinearGradient>
    </Pressable>
  );
}

function SmallTile({
  title,
  subtitle,
  icon,
  tint,
  onPress,
}: {
  title: string;
  subtitle: string;
  icon: keyof typeof ICONS;
  tint: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      style={({ pressed }) => [styles.tile, { borderColor: `${tint}55` }, pressed && styles.pressed]}>
      <View style={[styles.tileIcon, { backgroundColor: `${tint}26` }]}>
        <Icon name={icon} color={tint} />
      </View>
      <Text style={styles.tileTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {title}
      </Text>
      <Text style={styles.tileSub}>{subtitle}</Text>
    </Pressable>
  );
}

const STEPS = [
  { label: 'Create a room', color: Colors.card.yellow },
  { label: 'Share the code', color: Colors.card.blue },
  { label: 'Play together', color: Colors.card.green },
];

/* ---------- screen ---------- */

export default function HomeScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState(getProfile);
  const { refreshProfile } = useOnlinePlayers();
  // Read again when coming back, e.g. after changing the name in Settings (also the name
  // other players see online).
  useFocusEffect(
    useCallback(() => {
      setProfile(getProfile());
      refreshProfile();
    }, [refreshProfile]),
  );

  if (!profile) return <Redirect href="/welcome" />;

  return (
    <ScreenBackground>
      {/* Soft colored glows behind everything. */}
      <Glow size={480} color="#9B5DE5" opacity={0.35} style={styles.glowTop} />
      <Glow size={460} color={Colors.card.blue} opacity={0.22} style={styles.glowBottom} />

      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.column} showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeInDown.duration(400)}>
            <ProfileCard
              name={profile.name}
              color={profile.avatarColor}
              photo={profile.photo?.url}
              onSettings={() => router.push('/settings')}
            />
          </Animated.View>

          <View style={styles.hero}>
            <CardFan />
            <Animated.View entering={FadeInDown.delay(450).duration(450)} style={styles.titleBlock}>
              <Text style={styles.brand} accessibilityRole="header">
                {APP_NAME}
              </Text>
              <Text style={styles.tagline}>Match colors. Match numbers. Beat your friends.</Text>
            </Animated.View>
          </View>

          <Animated.View entering={FadeInUp.delay(550).duration(450)} style={styles.menu}>
            <CreateTile onPress={() => router.push('/create')} />
            <View style={styles.row}>
              <SmallTile
                title="Join room"
                subtitle="Enter a friend's code"
                icon="join"
                tint={Colors.card.blue}
                onPress={() => router.push('/join')}
              />
              <SmallTile
                title="Card guide"
                subtitle="What every card does"
                icon="book"
                tint={Colors.card.green}
                onPress={() => router.push('/cards')}
              />
            </View>
          </Animated.View>

          <Animated.View entering={FadeInUp.delay(700).duration(450)} style={styles.steps}>
            {STEPS.map((step, i) => (
              <View key={step.label} style={styles.step}>
                <View style={[styles.stepDot, { backgroundColor: step.color }]}>
                  <Text style={styles.stepNum}>{i + 1}</Text>
                </View>
                <Text style={styles.stepText}>{step.label}</Text>
              </View>
            ))}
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
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingVertical: Spacing.md,
    gap: Spacing.lg,
  },
  glowTop: {
    top: 60,
    alignSelf: 'center',
  },
  glowBottom: {
    bottom: -200,
    left: -180,
  },

  /* header */
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md - 2,
    paddingVertical: 14,
    paddingLeft: 14,
    paddingRight: 12,
    borderRadius: 26,
    borderWidth: 1,
    overflow: 'hidden',
    boxShadow: '0 10px 24px rgba(0,0,0,0.25)',
  },
  avatarRing: {
    padding: 3,
    borderRadius: 999,
    borderWidth: 2,
  },
  onlineDot: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: Colors.card.green,
    borderWidth: 3,
    borderColor: Colors.bgTop,
  },
  greeting: {
    flex: 1,
    gap: 1,
  },
  hello: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    letterSpacing: 0.3,
    color: Colors.textMuted,
  },
  name: {
    fontFamily: Fonts.display,
    fontSize: 26,
    color: Colors.text,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.card.green,
  },
  statusText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: '#8FD9B0',
  },
  roundBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  roundBtnPressed: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    transform: [{ scale: 0.94 }],
  },

  /* hero */
  hero: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  titleBlock: {
    alignItems: 'center',
    gap: 4,
  },
  brand: {
    fontFamily: Fonts.display,
    fontSize: 48,
    color: Colors.text,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 0,
  },
  tagline: {
    fontFamily: Fonts.body,
    fontSize: 15,
    color: Colors.textMuted,
    textAlign: 'center',
  },

  /* menu */
  menu: {
    gap: Spacing.md - 4,
  },
  pressed: {
    transform: [{ translateY: 3 }, { scale: 0.99 }],
  },
  createWrap: {
    borderRadius: 24,
    boxShadow: '0 6px 0 #B9831A',
  },
  create: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md - 2,
    paddingVertical: 18,
    paddingHorizontal: 18,
    borderRadius: 24,
  },
  createIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  tileText: {
    flex: 1,
    gap: 2,
  },
  createTitle: {
    fontFamily: Fonts.display,
    fontSize: 26,
    color: '#2A1D00',
  },
  createSub: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: '#6B4A00',
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.md - 4,
  },
  tile: {
    flex: 1,
    gap: 6,
    padding: 16,
    borderRadius: 22,
    backgroundColor: Colors.surface,
    borderWidth: 1,
  },
  tileIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  tileTitle: {
    fontFamily: Fonts.display,
    fontSize: 20,
    color: Colors.text,
  },
  tileSub: {
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 16,
    color: Colors.textMuted,
  },

  /* how it works */
  steps: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  step: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  stepDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {
    fontFamily: Fonts.display,
    fontSize: 14,
    color: '#1C1B22',
  },
  stepText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.textMuted,
    textAlign: 'center',
  },
});
