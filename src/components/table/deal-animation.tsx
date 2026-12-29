import { memo, useEffect } from 'react';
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

type Flight = { fromX: number; fromY: number; toX: number; toY: number; delay: number; width: number };

/**
 * One face-down card tossed from the deck to a player: it lifts off the deck, flies in an
 * arc with a spin, then shrinks into their seat.
 *
 * Takes plain numbers and is memoized, so the table re-rendering mid-deal (new point
 * objects each time) does not re-render every card or re-register its animation.
 */
const FlyingCard = memo(function FlyingCard({ fromX, fromY, toX, toY, delay, width }: Flight) {
  const t = useSharedValue(0);

  useEffect(() => {
    t.set(withDelay(delay, withTiming(1, { duration: DEAL_FLY_MS, easing: Easing.inOut(Easing.quad) })));
  }, [delay, t]);

  // The arc bends up from the straight line, more for players further away.
  const dist = Math.hypot(toX - fromX, toY - fromY);
  const ctrlX = (fromX + toX) / 2;
  const ctrlY = (fromY + toY) / 2 - Math.min(140, dist * 0.35);
  // Cards to the left spin one way, cards to the right the other.
  const spin = toX < fromX ? -1 : 1;

  const style = useAnimatedStyle(() => {
    const p = t.get();
    const q = 1 - p;
    // Quadratic curve from the deck, bending through ctrl, to the seat.
    const x = q * q * fromX + 2 * q * p * ctrlX + p * p * toX;
    const y = q * q * fromY + 2 * q * p * ctrlY + p * p * toY;
    // A quick lift off the deck, then smaller as it lands.
    const scale = p < 0.15 ? 1 + (p / 0.15) * 0.18 : 1.18 - ((p - 0.15) / 0.85) * 0.7;
    return {
      opacity: p === 0 ? 0 : p > 0.88 ? (1 - p) / 0.12 : 1,
      transform: [
        { translateX: x - width / 2 },
        { translateY: y - width * 0.75 },
        { rotate: `${spin * p * 540}deg` },
        { scale },
      ],
    };
  });

  return (
    <Animated.View style={[styles.card, style]} pointerEvents="none">
      <CardBack width={width} />
    </Animated.View>
  );
});

/** Deals cards round the table one at a time, like a real dealer. */
export function DealAnimation({ from, seats, perSeat, cardWidth }: Props) {
  const flights: (Flight & { key: number })[] = [];
  for (let round = 0; round < perSeat; round++) {
    seats.forEach((to, i) => {
      const k = round * seats.length + i;
      flights.push({ key: k, fromX: from.x, fromY: from.y, toX: to.x, toY: to.y, delay: k * DEAL_STEP_MS, width: cardWidth });
    });
  }
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {flights.map(({ key, ...f }) => (
        <FlyingCard key={key} {...f} />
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
