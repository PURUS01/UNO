import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { CardBack } from '@/components/playing-card';
import { DEAL_FLY_MS, DEAL_STEP_MS } from '@/game/deck';

type Point = { x: number; y: number };

type Props = {
  /** Centre of the draw pile, where every card starts. */
  from: Point;
  /** Centre of each seat's avatar, in seat order. */
  seats: Point[];
  /** Cards that fly to each seat (the real deal may be bigger). */
  perSeat: number;
  cardWidth: number;
};

/** One face-down card flying from the deck to a player, then fading into their seat. */
function FlyingCard({ from, to, delay, width }: { from: Point; to: Point; delay: number; width: number }) {
  const t = useSharedValue(0);

  useEffect(() => {
    t.set(withDelay(delay, withTiming(1, { duration: DEAL_FLY_MS, easing: Easing.out(Easing.cubic) })));
  }, [delay, t]);

  const style = useAnimatedStyle(() => {
    const p = t.get();
    return {
      opacity: p === 0 ? 0 : p > 0.85 ? (1 - p) / 0.15 : 1,
      transform: [
        { translateX: from.x + (to.x - from.x) * p - width / 2 },
        { translateY: from.y + (to.y - from.y) * p - width * 0.75 },
        { rotate: `${p * 360}deg` },
        { scale: 1 - p * 0.45 },
      ],
    };
  });

  return (
    <Animated.View style={[styles.card, style]} pointerEvents="none">
      <CardBack width={width} />
    </Animated.View>
  );
}

/** Deals cards round the table one at a time, like a real dealer. */
export function DealAnimation({ from, seats, perSeat, cardWidth }: Props) {
  const flights: { key: number; to: Point; delay: number }[] = [];
  for (let round = 0; round < perSeat; round++) {
    seats.forEach((to, i) => {
      const k = round * seats.length + i;
      flights.push({ key: k, to, delay: k * DEAL_STEP_MS });
    });
  }
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {flights.map((f) => (
        <FlyingCard key={f.key} from={from} to={f.to} delay={f.delay} width={cardWidth} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
