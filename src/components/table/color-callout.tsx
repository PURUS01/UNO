import { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Colors, Fonts, type CardColor } from '@/constants/theme';

type Props = {
  /** The color to match. A change shows its name, e.g. "RED!". */
  color: CardColor;
  /** Off before the cards are dealt, so the first color is not announced. */
  active: boolean;
  /** Where the text is centered, inside the table. */
  y: number;
};

const HOLD_MS = 900;

/**
 * When the color to match changes, its name pops up on the table in that color
 * ("BLUE!") and fades away, so everyone notices the change.
 */
export function ColorCallout({ color, active, y }: Props) {
  const reduceMotion = useReducedMotion();
  const show = useSharedValue(0);
  const pop = useSharedValue(0);
  const prev = useRef<CardColor | null>(null);
  // The color being announced; it stays until the next change.
  const [shown, setShown] = useState(color);

  useEffect(() => {
    if (!active) {
      prev.current = null;
      return;
    }
    const before = prev.current;
    prev.current = color;
    if (before === null || before === color) return;
    setShown(color);
    show.set(
      withSequence(
        withTiming(1, { duration: 160 }),
        withDelay(HOLD_MS, withTiming(0, { duration: 380, easing: Easing.in(Easing.quad) })),
      ),
    );
    pop.set(0);
    pop.set(reduceMotion ? 1 : withSpring(1, { damping: 9, stiffness: 180 }));
  }, [active, color, show, pop, reduceMotion]);

  const style = useAnimatedStyle(() => ({
    opacity: show.get(),
    transform: [{ scale: 0.5 + pop.get() * 0.5 }, { translateY: (1 - show.get()) * -10 }],
  }));

  const fill = Colors.card[shown];
  return (
    <Animated.Text
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[styles.text, { top: y - 32, color: fill, textShadowColor: `${fill}AA` }, style]}>
      {shown.toUpperCase()}!
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  text: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontFamily: Fonts.display,
    fontSize: 54,
    lineHeight: 64,
    letterSpacing: 2,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 18,
  },
});
