import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Avatar } from '@/components/avatar';
import { CardFan } from '@/components/card-fan';
import { Glow } from '@/components/glow';
import { ScreenBackground } from '@/components/screen-background';
import { APP_NAME, Colors, Fonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { getProfile } from '@/lib/profile';

/* ---------- small line icons ---------- */

const ICONS = {
  plus: 'M12 5v14M5 12h14',
  join: 'M10 17l5-5-5-5M15 12H3M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5',
  book: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z',
  chevron: 'M9 6l6 6-6 6',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01',
} as const;

function Icon({ name, color, size = 22 }: { name: keyof typeof ICONS; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={ICONS[name]} stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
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
  const [profile] = useState(getProfile);

  if (!profile) return <Redirect href="/welcome" />;

  return (
    <ScreenBackground>
      {/* Soft colored glows behind everything. */}
      <Glow size={480} color="#9B5DE5" opacity={0.35} style={styles.glowTop} />
      <Glow size={460} color={Colors.card.blue} opacity={0.22} style={styles.glowBottom} />

      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.column} showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeInDown.duration(400)} style={styles.header}>
            <Avatar name={profile.name} color={profile.avatarColor} size={50} />
            <View style={styles.greeting}>
              <Text style={styles.hello}>Welcome back,</Text>
              <Text style={styles.name} numberOfLines={1}>
                {profile.name}
              </Text>
            </View>
            <Pressable
              onPress={() => router.push('/about')}
              accessibilityRole="button"
              accessibilityLabel="App info and updates"
              hitSlop={8}
              style={({ pressed }) => [styles.infoBtn, pressed && styles.editPressed]}>
              <Icon name="info" color={Colors.text} size={20} />
            </Pressable>
            <Pressable
              onPress={() => router.push('/welcome')}
              accessibilityRole="button"
              accessibilityLabel="Edit your name and color"
              hitSlop={8}
              style={({ pressed }) => [styles.edit, pressed && styles.editPressed]}>
              <Text style={styles.editText}>Edit</Text>
            </Pressable>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md - 4,
    padding: Spacing.sm + 2,
    paddingRight: Spacing.md - 4,
    borderRadius: 22,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  greeting: {
    flex: 1,
  },
  hello: {
    fontFamily: Fonts.body,
    fontSize: 13,
    color: Colors.textMuted,
  },
  name: {
    fontFamily: Fonts.display,
    fontSize: 24,
    color: Colors.text,
  },
  edit: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: Colors.surfaceStrong,
  },
  infoBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceStrong,
  },
  editPressed: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  editText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.text,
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
