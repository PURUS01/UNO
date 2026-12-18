import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { PlayingCard } from '@/components/playing-card';
import type { CardColor } from '@/constants/theme';

const CARDS: { color: CardColor; label: string; rotate: number; x: number; y: number }[] = [
  { color: 'red', label: '7', rotate: -24, x: -96, y: 22 },
  { color: 'yellow', label: '⇄', rotate: -8, x: -34, y: 2 },
  { color: 'green', label: '+2', rotate: 8, x: 34, y: 2 },
  { color: 'wild', label: '+4', rotate: 24, x: 96, y: 22 },
];

const CARD_WIDTH = 92;

function FloatingCard({ index, ...card }: (typeof CARDS)[number] & { index: number }) {
  const lift = useSharedValue(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) return;
    lift.set(
      withDelay(
        index * 220,
        withRepeat(
          withSequence(
            withTiming(-10, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
            withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
          ),
          -1,
        ),
      ),
    );
  }, [index, lift, reduceMotion]);

  const animated = useAnimatedStyle(() => ({
    transform: [
      { translateX: card.x },
      { translateY: card.y + lift.get() },
      { rotate: `${card.rotate}deg` },
    ],
  }));

  return (
    <Animated.View
      entering={FadeInDown.delay(120 + index * 110).springify().damping(14)}
      style={[styles.slot, animated]}>
      <PlayingCard color={card.color} label={card.label} width={CARD_WIDTH} />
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
