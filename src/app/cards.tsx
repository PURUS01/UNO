import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PlayingCard } from '@/components/playing-card';
import { ScreenBackground } from '@/components/screen-background';
import { Colors, Fonts, MaxContentWidth, Spacing } from '@/constants/theme';
import {
  ACTION_CARDS,
  DECK_SUMMARY,
  DECK_TOTAL,
  NUMBER_CARDS,
  SPECIAL_CARDS,
  WILD_CARDS,
  type GuideCard,
} from '@/game/card-guide';

function Chip({ text, tone = 'plain' }: { text: string; tone?: 'plain' | 'gold' }) {
  return (
    <View style={[styles.chip, tone === 'gold' && styles.chipGold]}>
      <Text style={[styles.chipText, tone === 'gold' && styles.chipTextGold]}>{text}</Text>
    </View>
  );
}

function CardRow({ card }: { card: GuideCard }) {
  return (
    <View style={styles.row}>
      <PlayingCard color={card.color} label={card.label} width={64} />
      <View style={styles.rowBody}>
        <Text style={styles.cardName}>{card.name}</Text>
        <View style={styles.chips}>
          {card.count !== '—' && <Chip text={`In deck: ${card.count}`} />}
        </View>
        <Text style={styles.effect}>{card.effect}</Text>
        {card.tip ? (
          <Text style={styles.tip}>
            <Text style={styles.tipLabel}>Tip  </Text>
            {card.tip}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function Section({
  title,
  intro,
  badge,
  delay,
  children,
}: {
  title: string;
  intro?: string;
  badge?: string;
  delay: number;
  children: React.ReactNode;
}) {
  return (
    <Animated.View entering={FadeInDown.delay(delay).duration(400)} style={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {title}
        </Text>
        {badge ? <Chip text={badge} /> : null}
      </View>
      {intro ? <Text style={styles.intro}>{intro}</Text> : null}
      <View style={styles.sectionBody}>{children}</View>
    </Animated.View>
  );
}

export default function CardGuideScreen() {
  const router = useRouter();

  return (
    <ScreenBackground>
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <View style={styles.topBar}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
            accessibilityRole="button"
            accessibilityLabel="Back"
            hitSlop={10}
            style={({ pressed }) => [styles.back, pressed && styles.backPressed]}>
            <Text style={styles.backText}>‹</Text>
          </Pressable>
          <Text style={styles.screenTitle}>Card Guide</Text>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.column}>
            <Animated.View entering={FadeInDown.duration(400)} style={styles.summary}>
              <Text style={styles.summaryBig}>{DECK_TOTAL}</Text>
              <Text style={styles.summaryLabel}>cards in one deck</Text>
              <View style={styles.summaryStats}>
                {DECK_SUMMARY.map((s) => (
                  <View key={s.label} style={styles.stat}>
                    <Text style={styles.statValue}>{s.value}</Text>
                    <Text style={styles.statLabel}>{s.label}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.summaryNote}>Games with 7 or more players use two decks.</Text>
            </Animated.View>

            <Section title="Number cards" delay={80}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.numberStrip}>
                {Array.from({ length: 10 }, (_, n) => (
                  <PlayingCard
                    key={n}
                    color={NUMBER_CARDS.colors[n % 4]}
                    label={String(n)}
                    width={54}
                  />
                ))}
              </ScrollView>
              <View style={styles.chips}>
                <Chip text="In deck: 76" />
              </View>
              <Text style={styles.effect}>{NUMBER_CARDS.effect}</Text>
              <Text style={styles.tip}>
                <Text style={styles.tipLabel}>Tip  </Text>
                {NUMBER_CARDS.tip}
              </Text>
            </Section>

            <Section
              title="Action cards"
              intro="Each comes in red, yellow, green and blue. Match by color or by symbol."
              delay={140}>
              {ACTION_CARDS.map((c) => (
                <CardRow key={c.id} card={c} />
              ))}
            </Section>

            <Section
              title="Wild cards"
              intro="Black cards you can play on anything. You always choose the next color."
              delay={200}>
              {WILD_CARDS.map((c) => (
                <CardRow key={c.id} card={c} />
              ))}
            </Section>

            <Section
              title="Optional cards"
              badge="Optional"
              intro="Not part of the standard deck. The host turns each one on when creating a room, and only those cards are added to that room's deck."
              delay={260}>
              {SPECIAL_CARDS.map((c) => (
                <CardRow key={c.id} card={c} />
              ))}
            </Section>

            <Text style={styles.footer}>
              The first player to put down their last card wins. A player with one card left is
              marked UNO!, so everyone can see who is about to win.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  topBar: {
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
  backPressed: {
    backgroundColor: Colors.surfaceStrong,
  },
  backText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 26,
    lineHeight: 28,
    color: Colors.text,
    marginTop: -2,
  },
  screenTitle: {
    fontFamily: Fonts.display,
    fontSize: 28,
    color: Colors.text,
  },
  scroll: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.xl * 2,
    paddingTop: Spacing.sm,
  },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  summary: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  summaryBig: {
    fontFamily: Fonts.display,
    fontSize: 64,
    lineHeight: 70,
    color: Colors.card.yellow,
  },
  summaryLabel: {
    fontFamily: Fonts.bodyBold,
    fontSize: 15,
    color: Colors.text,
  },
  summaryStats: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
    alignSelf: 'stretch',
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.sm + 2,
    borderRadius: 14,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  statValue: {
    fontFamily: Fonts.display,
    fontSize: 24,
    color: Colors.text,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    fontFamily: Fonts.body,
    fontSize: 12,
    color: Colors.textMuted,
  },
  summaryNote: {
    fontFamily: Fonts.body,
    fontSize: 13,
    color: Colors.textMuted,
    marginTop: Spacing.sm + 2,
  },
  section: {
    backgroundColor: Colors.surface,
    borderColor: Colors.line,
    borderWidth: 1,
    borderRadius: 22,
    padding: Spacing.md + 2,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sectionTitle: {
    fontFamily: Fonts.display,
    fontSize: 24,
    color: Colors.text,
  },
  intro: {
    fontFamily: Fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textMuted,
    marginTop: Spacing.xs,
  },
  sectionBody: {
    marginTop: Spacing.md,
    gap: Spacing.md + 4,
  },
  numberStrip: {
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
    paddingRight: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.md,
    alignItems: 'flex-start',
  },
  rowBody: {
    flex: 1,
    gap: Spacing.xs + 2,
  },
  cardName: {
    fontFamily: Fonts.display,
    fontSize: 19,
    color: Colors.text,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: Colors.surfaceStrong,
  },
  chipGold: {
    backgroundColor: 'rgba(243,182,44,0.18)',
  },
  chipText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: Colors.textMuted,
  },
  chipTextGold: {
    color: Colors.card.yellow,
  },
  effect: {
    fontFamily: Fonts.body,
    fontSize: 15,
    lineHeight: 21,
    color: Colors.text,
  },
  tip: {
    fontFamily: Fonts.body,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textMuted,
  },
  tipLabel: {
    fontFamily: Fonts.bodyBold,
    color: Colors.card.yellow,
  },
  footer: {
    fontFamily: Fonts.body,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: Spacing.md,
  },
});
