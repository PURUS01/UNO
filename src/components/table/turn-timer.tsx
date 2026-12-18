import { useEffect } from 'react';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { Colors } from '@/constants/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const STROKE = 4;

type Props = {
  size: number;
  /** Full length of a turn, so a half-used turn shows a half ring. */
  totalMs: number;
  /** Local time (Date.now() based) when the turn runs out. */
  endsAt: number;
};

/** A ring that empties clockwise as the turn time runs out. */
export function TurnTimer({ size, totalMs, endsAt }: Props) {
  const progress = useSharedValue(1);
  const r = (size - STROKE) / 2;
  const circumference = 2 * Math.PI * r;

  useEffect(() => {
    const remaining = Math.max(0, endsAt - Date.now());
    const start = Math.min(1, remaining / totalMs);
    // The ring carries information (time left), so it runs even with reduced motion on.
    progress.set(
      withSequence(
        withTiming(start, { duration: 0 }),
        withTiming(0, { duration: remaining, easing: Easing.linear, reduceMotion: ReduceMotion.Never }),
      ),
    );
  }, [endsAt, totalMs, progress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.get()),
  }));

  return (
    <Svg
      width={size}
      height={size}
      style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}
      pointerEvents="none">
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke="rgba(255,255,255,0.15)"
        strokeWidth={STROKE}
        fill="none"
      />
      <AnimatedCircle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={Colors.card.yellow}
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeDasharray={circumference}
        fill="none"
        animatedProps={animatedProps}
      />
    </Svg>
  );
}
