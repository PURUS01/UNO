import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { CardBack } from '@/components/playing-card';
import { Colors } from '@/constants/theme';

/** Cards drawn in the riffle (the deck itself stays underneath). */
const CARDS = 8;
const SPLIT_MS = 210;
const MERGE_MS = 230;
/** The riffle: two splits and merges, the last card leaving 3 * 45 + 22 ms after the first. */
const RIFFLE_MS = 2 * (SPLIT_MS + MERGE_MS) + 3 * 45 + 22;
/** Riffle, flash and its spring settling; after this the sprites are removed. */
const TOTAL_MS = RIFFLE_MS + 140 + 1200;

type Props = {
  /** Changes each time the deck is shuffled; -1 plays nothing. */
  playKey: number;
  width: number;
};

/** One card of the riffle: out to its side of the spread, back into the deck, twice. */
function RiffleCard({ index, width, playKey }: { index: number; width: number; playKey: number }) {
  const p = useSharedValue(0);
  const side = index % 2 === 0 ? -1 : 1;
  const layer = Math.floor(index / 2);

  useEffect(() => {
    if (playKey < 0) return;
    // Each card leaves and lands a moment after the one below it, so they interleave.
    const delay = layer * 45 + (side > 0 ? 22 : 0);
    const out = () => withTiming(1, { duration: SPLIT_MS, easing: Easing.out(Easing.cubic) });
    const back = () => withTiming(0, { duration: MERGE_MS, easing: Easing.in(Easing.quad) });
    p.set(0);
    p.set(withDelay(delay, withSequence(out(), back(), out(), back())));
  }, [playKey, p, layer, side]);

  const style = useAnimatedStyle(() => {
    const v = p.get();
    return {
      opacity: v > 0.02 ? 1 : 0,
      transform: [
        { translateX: side * v * (width * 0.8 + layer * 5) },
        { translateY: -v * (8 + layer * 6) },
        { rotate: `${side * v * (16 - layer * 2)}deg` },
      ],
    };
  });

  return (
    <Animated.View style={[styles.card, style]}>
      <CardBack width={width} />
    </Animated.View>
  );
}

/** Bounce and a gold flash once the riffle is done. */
function useFinish(playKey: number, done: SharedValue<number>) {
  useEffect(() => {
    if (playKey < 0) return;
    done.set(0);
    done.set(
      withDelay(
        RIFFLE_MS,
        withSequence(withTiming(1, { duration: 140 }), withSpring(0, { damping: 8, stiffness: 160 })),
      ),
    );
  }, [playKey, done]);
}

/**
 * The host's Shuffle deck: the top cards split into a fan on both sides, then riffle back
 * into the deck in turn, twice, and the deck bounces with a gold flash.
 */
export function ShuffleAnimation({ playKey, width }: Props) {
  const reduceMotion = useReducedMotion();
  // The shuffle being shown. It stays until it finishes, even if playKey goes back to -1
  // because another move came in. The sprites are only mounted while it plays.
  const [play, setPlay] = useState({ key: -1, done: true });
  if (playKey >= 0 && playKey !== play.key) setPlay({ key: playKey, done: false });
  useEffect(() => {
    if (play.done) return;
    const t = setTimeout(() => setPlay((p) => (p === play ? { ...p, done: true } : p)), TOTAL_MS);
    return () => clearTimeout(t);
  }, [play]);

  const done = useSharedValue(0);
  useFinish(play.key, done);

  const flash = useAnimatedStyle(() => ({
    opacity: done.get() * 0.9,
    transform: [{ scale: 1 + done.get() * 0.12 }],
  }));

  if (reduceMotion || play.done) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View
        style={[
          styles.flash,
          { width: width * 1.25, height: width * 1.75, borderRadius: width * 0.2, left: -width * 0.125, top: -width * 0.125 },
          flash,
        ]}
      />
      {Array.from({ length: CARDS }, (_, i) => (
        <RiffleCard key={i} index={i} width={width} playKey={play.key} />
      ))}
    </View>
  );
}

/** Use on the deck itself: it squeezes while the cards are out and bounces at the end. */
export function useDeckBounce(playKey: number) {
  const bounce = useSharedValue(0);
  useEffect(() => {
    if (playKey < 0) return;
    bounce.set(0);
    bounce.set(
      withSequence(
        withTiming(-1, { duration: SPLIT_MS }),
        withDelay(RIFFLE_MS - 2 * SPLIT_MS, withTiming(0, { duration: SPLIT_MS })),
        withTiming(1, { duration: 120 }),
        withSpring(0, { damping: 6, stiffness: 180 }),
      ),
    );
  }, [playKey, bounce]);
  return useAnimatedStyle(() => ({ transform: [{ scale: 1 + bounce.get() * 0.08 }] }));
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  flash: {
    position: 'absolute',
    borderWidth: 3,
    borderColor: Colors.card.yellow,
    backgroundColor: 'rgba(243,182,44,0.18)',
    boxShadow: '0 0 24px rgba(243,182,44,0.8)',
  },
});
