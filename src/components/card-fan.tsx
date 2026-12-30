import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { PlayingCard } from '@/components/playing-card';
import type { CardColor } from '@/constants/theme';

const CARDS: { color: CardColor; label: string; rotate: number; x: number; y: number }[] = [
  { color: 'red', label: '7', rotate: -24, x: -96, y: 22 },
  { color: 'yellow', label: '⇄', rotate: -8, x: -34, y: 2 },
  { color: 'green', label: '+2', rotate: 8, x: 34, y: 2 },
  { color: 'wild', label: '+4', rotate: 24, x: 96, y: 22 },
];

const CARD_WIDTH = 92;
/** How far each card floats up, and how long one way takes. */
const FLOAT_PX = 10;
const FLOAT_MS = 1400;

const pose = (card: (typeof CARDS)[number], lift: number) => ({
  transform: [{ translateX: card.x }, { translateY: card.y - lift }, { rotate: `${card.rotate}deg` }],
});

/**
 * The gentle float is a CSS animation: the browser (or the UI thread on phones) runs it,
 * so the idle home screen does no JavaScript work every frame.
 */
const FLOATS = CARDS.map((card) => ({ from: pose(card, 0), to: pose(card, FLOAT_PX) }));

function FloatingCard({ index, ...card }: (typeof CARDS)[number] & { index: number }) {
  const reduceMotion = useReducedMotion();
  return (
    <Animated.View entering={FadeInDown.delay(120 + index * 110).springify().damping(14)} style={styles.slot}>
      <Animated.View
        style={[
          pose(card, 0),
          !reduceMotion && {
            animationName: FLOATS[index],
            animationDuration: `${FLOAT_MS}ms`,
            animationDelay: `${index * 220}ms`,
            animationTimingFunction: 'ease-in-out',
            animationDirection: 'alternate',
            animationIterationCount: 'infinite',
          },
        ]}>
        <PlayingCard color={card.color} label={card.label} width={CARD_WIDTH} />
      </Animated.View>
    </Animated.View>
  );
}

export function CardFan() {
  return (
    <View style={styles.fan} accessible={false} importantForAccessibility="no-hide-descendants">
      {CARDS.map((card, i) => (
        <FloatingCard key={card.color} index={i} {...card} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fan: {
    height: CARD_WIDTH * 1.5 + 40,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slot: {
    position: 'absolute',
  },
});
