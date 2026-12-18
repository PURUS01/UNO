import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Glow } from '@/components/glow';
import { PlayingCard } from '@/components/playing-card';
import { APP_NAME, Colors, Fonts, type CardColor } from '@/constants/theme';

const CARD = 84;
/** The native splash shows the same three cards smaller; the animation starts from there. */
const START_SCALE = 51 / CARD;

const CARDS: { color: CardColor; label: string; from: Pose; to: Pose }[] = [
  { color: 'red', label: '7', from: { x: -30, y: 7, r: -20 }, to: { x: -86, y: 14, r: -20 } },
  { color: 'wild', label: '+4', from: { x: 30, y: 7, r: 20 }, to: { x: 86, y: 14, r: 20 } },
  { color: 'green', label: '+2', from: { x: 0, y: -2, r: 0 }, to: { x: 0, y: -10, r: 0 } },
];
type Pose = { x: number; y: number; r: number };

/** How long the intro stays before fading out, and the fade itself. */
const HOLD_MS = 1900;
const FADE_MS = 380;

function FanCard({ card, spread, leave }: { card: (typeof CARDS)[number]; spread: SharedValue<number>; leave: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const p = spread.get();
    const lerp = (a: number, b: number) => a + (b - a) * p;
    return {
      transform: [
        { translateX: lerp(card.from.x, card.to.x) },
        { translateY: lerp(card.from.y, card.to.y) - leave.get() * 30 },
        { rotate: `${lerp(card.from.r, card.to.r)}deg` },
        { scale: interpolate(p, [0, 1], [START_SCALE, 1]) + leave.get() * 0.15 },
      ],
    };
  });
  return (
    <Animated.View style={[styles.card, style]}>
      <PlayingCard color={card.color} label={card.label} width={CARD} />
    </Animated.View>
  );
}

function Dot({ color, index, reduceMotion }: { color: string; index: number; reduceMotion: boolean }) {
  const y = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    y.set(
      withDelay(
        index * 140,
        withRepeat(
          withSequence(
            withTiming(-7, { duration: 280, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: 280, easing: Easing.in(Easing.quad) }),
          ),
          -1,
        ),
      ),
    );
  }, [index, reduceMotion, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />;
}

/**
 * Opening animation shown over the app on launch. It starts where the native splash
 * left off (three small cards), fans them out, shows the name, then fades away.
 */
export function IntroSplash({ onDone }: { onDone: () => void }) {
  const reduceMotion = useReducedMotion();
  const spread = useSharedValue(0);
  const title = useSharedValue(0);
  const leave = useSharedValue(0);

  useEffect(() => {
    const hold = reduceMotion ? 700 : HOLD_MS;
    if (reduceMotion) {
      spread.set(1);
      title.set(1);
    } else {
      spread.set(withDelay(120, withSpring(1, { damping: 11, stiffness: 120 })));
      title.set(withDelay(420, withTiming(1, { duration: 450, easing: Easing.out(Easing.cubic) })));
    }
    leave.set(withDelay(hold, withTiming(1, { duration: FADE_MS, easing: Easing.in(Easing.quad) })));
    const t = setTimeout(onDone, hold + FADE_MS);
    return () => clearTimeout(t);
  }, [leave, onDone, reduceMotion, spread, title]);

  const rootStyle = useAnimatedStyle(() => ({ opacity: 1 - leave.get() }));
  const fanStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -60 * spread.get() }] }));
  const titleStyle = useAnimatedStyle(() => ({
    opacity: title.get(),
    transform: [{ translateY: 20 * (1 - title.get()) }, { scale: 0.9 + 0.1 * title.get() }],
  }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, rootStyle]} pointerEvents="none">
      <LinearGradient
        colors={[Colors.bgTop, '#1E1A40', Colors.bgBottom]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      <Glow size={520} color="#9B5DE5" opacity={0.4} style={styles.glow} />
      <View style={styles.center}>
        <Animated.View style={[styles.fan, fanStyle]}>
          {CARDS.map((c) => (
            <FanCard key={c.color} card={c} spread={spread} leave={leave} />
          ))}
        </Animated.View>
        <Animated.View style={[styles.titleBlock, titleStyle]}>
          <Text style={styles.title}>{APP_NAME}</Text>
          <Text style={styles.tagline}>Play cards with your friends</Text>
          <View style={styles.dots}>
            <Dot color={Colors.card.red} index={0} reduceMotion={reduceMotion} />
            <Dot color={Colors.card.yellow} index={1} reduceMotion={reduceMotion} />
            <Dot color={Colors.card.green} index={2} reduceMotion={reduceMotion} />
            <Dot color={Colors.card.blue} index={3} reduceMotion={reduceMotion} />
          </View>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  glow: {
    alignSelf: 'center',
    top: '50%',
    marginTop: -330,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fan: {
    width: CARD,
    height: CARD * 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    position: 'absolute',
  },
  titleBlock: {
    position: 'absolute',
    top: '50%',
    marginTop: 40,
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontFamily: Fonts.display,
    fontSize: 52,
    color: Colors.text,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 0,
  },
  tagline: {
    fontFamily: Fonts.bodyBold,
    fontSize: 15,
    color: Colors.textMuted,
  },
  dots: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 18,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
