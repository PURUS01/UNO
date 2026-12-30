import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { emoteInfo, type Emote, type Pose } from '@/constants/emotes';

/* Body sizes, in units of a 100 x 110 box. Joint to joint lengths. */
const BOX_W = 100;
const BOX_H = 110;
const HIP_X = 50;
const HIP_Y = 62;
const TORSO_L = 26;
/** Where the spine bends, measured down from the top of the torso. */
const SPINE_BEND = 13;
const CHEST_W = 18;
const CHEST_H = 16;
const WAIST_W = 13;
const HEAD_R = 9.5;
const NECK_H = 4;
const SHOULDER_IN = 2.8;
const UPPER_ARM = 14;
const FOREARM = 13;
const UPPER_ARM_W = 7.5;
const FOREARM_W = 6.5;
const HAND_R = 4;
const HIP_OUT = 4.5;
const THIGH = 17;
const SHIN = 17;
const LEG = THIGH + SHIN;
const THIGH_W = 10;
const SHIN_W = 8.5;
/** The floor, just under the feet of a standing body. */
const FLOOR_Y = HIP_Y + LEG + 3;

/* `a` is how high the body is off the ground (jumps), for the shadow. */
const CHANNELS = ['t', 'h', 'y', 'a', 'x', 'r', 'la0', 'la1', 'ra0', 'ra1', 'll0', 'll1', 'rl0', 'rl1'] as const;
type Channel = (typeof CHANNELS)[number];
type Tracks = Record<Channel, number[]>;

/**
 * Follow-through: how far (in poses) each part trails the body. Heads, hands and feet
 * arriving a moment late is what makes movement look loose and natural.
 */
const LAG: Record<Channel, number> = {
  x: 0,
  y: 0,
  a: 0,
  r: 0,
  t: 0.05,
  h: 0.18,
  la0: 0.04,
  ra0: 0.04,
  la1: 0.14,
  ra1: 0.14,
  ll0: 0,
  rl0: 0,
  ll1: 0.08,
  rl1: 0.08,
};

const rad = (deg: number) => (deg * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** How far below the hip a foot is, for a leg's hip and knee angles. */
function footDrop([hip, knee]: readonly [number, number]): number {
  return THIGH * Math.cos(rad(hip)) + SHIN * Math.cos(rad(hip + knee));
}

/** A leg is standing on the floor when it points roughly down. */
const isStanding = ([hip]: readonly [number, number]) => hip > -35 && hip < 45;

/** Share of a body lean the head turns back against, to keep the eyes level. */
const HEAD_LEVEL = 0.35;

/** One value per channel for a pose, with relaxed arms and legs where not given. */
function flatten(p: Pose): Record<Channel, number> {
  const la = p.la ?? [12, -8];
  const ra = p.ra ?? [12, -8];
  const x = p.x ?? 0;
  const air = p.y ?? 0;
  // Feet stay where they are when the hips sway sideways: standing legs angle back
  // towards them (only on the ground, and not while lying down).
  const plant = air <= 0 && !p.r ? deg(Math.atan(x / LEG)) : 0;
  let ll = p.ll ?? [5, 0];
  let rl = p.rl ?? [5, 0];
  if (isStanding(ll)) ll = [ll[0] + plant, ll[1]];
  if (isStanding(rl)) rl = [rl[0] - plant, rl[1]];
  const t = p.t ?? 0;
  // Feet stay on the floor: bent knees lower the hips, by however much the lower foot
  // rises. `y` only lifts the body off the ground (jumps).
  const ground = Math.max(footDrop(ll), footDrop(rl)) - LEG;
  return {
    t,
    h: (p.h ?? 0) - t * HEAD_LEVEL,
    y: air + ground,
    a: Math.max(0, air),
    x,
    r: p.r ?? 0,
    la0: la[0],
    la1: la[1],
    ra0: ra[0],
    ra1: ra[1],
    ll0: ll[0],
    ll1: ll[1],
    rl0: rl[0],
    rl1: rl[1],
  };
}

/**
 * Each channel's values through the loop: the poses, then the first pose again (plus any
 * spin), with one extra point before and after so the curve flows round the loop.
 */
function buildTracks(poses: readonly Pose[], spin = 0): Tracks {
  const flat = poses.map(flatten);
  const n = flat.length;
  const tracks = {} as Tracks;
  for (const c of CHANNELS) {
    const turn = c === 'r' ? spin * 360 : 0;
    const values = flat.map((f) => f[c]);
    const prev = values[(n - 1 + n) % n] - turn;
    const next = values[1 % n] + turn;
    tracks[c] = [prev, ...values, values[0] + turn, next];
  }
  return tracks;
}

/**
 * Value of a track at loop position p (0 .. poses), on a smooth curve through the poses
 * (Catmull-Rom), so the body keeps flowing instead of stopping at every pose.
 */
function sample(track: number[], p: number, lag: number): number {
  'worklet';
  const n = track.length - 3;
  let q = p - lag;
  if (q < 0) q += n;
  const i = Math.min(Math.max(Math.floor(q), 0), n - 1);
  const t = q - i;
  const p0 = track[i];
  const p1 = track[i + 1];
  const p2 = track[i + 2];
  const p3 = track[i + 3];
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
}

function useRotate(tracks: Tracks, p: SharedValue<number>, channel: Channel, sign: 1 | -1, lagOn: boolean, share = 1) {
  const lag = lagOn ? LAG[channel] : 0;
  return useAnimatedStyle(() => ({
    transform: [{ rotate: `${sign * share * sample(tracks[channel], p.get(), lag)}deg` }],
  }));
}

/** Upper arm: turns at the shoulder, and the shoulder lifts a little as the arm goes overhead. */
function useUpperArm(tracks: Tracks, p: SharedValue<number>, channel: 'la0' | 'ra0', sign: 1 | -1, lagOn: boolean, k: number) {
  const lag = lagOn ? LAG[channel] : 0;
  return useAnimatedStyle(() => {
    const angle = sample(tracks[channel], p.get(), lag);
    const lift = Math.min(Math.max((Math.abs(angle) - 95) / 70, 0), 1) * 2 * k;
    return { transform: [{ translateY: -lift }, { rotate: `${sign * angle}deg` }] };
  });
}

type LimbProps = {
  k: number;
  /** Joint (shoulder or hip) position in the parent, in body units. */
  x: number;
  y: number;
  upper: number;
  lower: number;
  upperW: number;
  lowerW: number;
  upperStyle: ReturnType<typeof useAnimatedStyle>;
  lowerStyle: ReturnType<typeof useAnimatedStyle>;
  color: string;
  end: 'hand' | 'footLeft' | 'footRight';
};

/** A two-part limb: the upper part turns at the shoulder or hip, the lower part at the elbow or knee. */
function Limb({ k, x, y, upper, lower, upperW, lowerW, upperStyle, lowerStyle, color, end }: LimbProps) {
  const uw = upperW * k;
  const lw = lowerW * k;
  return (
    <Animated.View
      style={[
        styles.abs,
        {
          left: x * k - uw / 2,
          top: y * k - uw / 2,
          width: uw,
          height: upper * k + uw,
          borderRadius: uw / 2,
          backgroundColor: color,
          transformOrigin: [uw / 2, uw / 2, 0],
        },
        upperStyle,
      ]}>
      <Animated.View
        style={[
          styles.abs,
          {
            left: (uw - lw) / 2,
            top: uw / 2 + upper * k - lw / 2,
            width: lw,
            height: lower * k + lw,
            borderRadius: lw / 2,
            backgroundColor: color,
            transformOrigin: [lw / 2, lw / 2, 0],
          },
          lowerStyle,
        ]}>
        {end === 'hand' ? (
          <View
            style={[
              styles.abs,
              {
                left: lw / 2 - HAND_R * k,
                top: lw / 2 + lower * k - HAND_R * 0.9 * k,
                width: HAND_R * 2 * k,
                height: HAND_R * 2.2 * k,
                borderRadius: HAND_R * k,
                backgroundColor: color,
              },
            ]}
          />
        ) : (
          <View
            style={[
              styles.abs,
              {
                left: end === 'footLeft' ? lw / 2 - 8 * k : lw / 2 - 2 * k,
                top: lw / 2 + lower * k - 1 * k,
                width: 10 * k,
                height: 5 * k,
                borderRadius: 2.5 * k,
                backgroundColor: color,
              },
            ]}
          />
        )}
      </Animated.View>
    </Animated.View>
  );
}

type Props = {
  emote: Emote;
  /** Height in points; the width is a little less. */
  size: number;
  /** Still picture when false. */
  playing?: boolean;
  color?: string;
};

/** A little character acting out an emote: dancing, waving, flipping… */
export const EmoteFigure = memo(function EmoteFigure({ emote, size, playing = true, color = '#FFFFFF' }: Props) {
  const info = emoteInfo(emote);
  const tracks = useMemo(() => buildTracks(info?.poses ?? [{}], info?.spin), [info]);
  const steps = tracks.t.length - 3;
  const still = Math.min(info?.still ?? 0, steps - 1);
  const loopMs = (info?.step ?? 300) * steps;
  const k = size / BOX_H;
  const p = useSharedValue(0);
  /** Slow breathing, 0 .. 1, so the body never looks frozen. */
  const breath = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(p);
    cancelAnimation(breath);
    if (playing) {
      p.set(0);
      p.set(withRepeat(withTiming(steps, { duration: loopMs, easing: Easing.linear }), -1, false));
      breath.set(withRepeat(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }), -1, true));
    } else {
      p.set(still);
      breath.set(0);
    }
    return () => {
      cancelAnimation(p);
      cancelAnimation(breath);
    };
  }, [p, breath, playing, steps, loopMs, still]);

  const body = useAnimatedStyle(() => ({
    transform: [
      { translateX: sample(tracks.x, p.get(), 0) * k },
      { translateY: -sample(tracks.y, p.get(), 0) * k },
      { rotate: `${sample(tracks.r, p.get(), 0)}deg` },
    ],
  }));
  // The shadow stays on the floor, and shrinks and fades as the body jumps.
  const shadow = useAnimatedStyle(() => {
    const air = Math.max(0, sample(tracks.a, p.get(), 0));
    const lift = Math.min(air / 30, 1);
    return {
      opacity: 0.5 * (1 - lift * 0.6),
      transform: [{ translateX: sample(tracks.x, p.get(), 0) * k }, { scaleX: 1 - lift * 0.45 }],
    };
  });
  // The spine bends in two places: low at the hips and again below the chest.
  const lowerBack = useRotate(tracks, p, 't', 1, playing, 0.45);
  const upperBack = useAnimatedStyle(() => {
    const lag = playing ? 0.1 : 0;
    return {
      transform: [
        { translateY: -breath.get() * 0.5 * k },
        { rotate: `${0.55 * sample(tracks.t, p.get(), lag)}deg` },
      ],
    };
  });
  const head = useRotate(tracks, p, 'h', 1, playing);
  // Left side turns clockwise to swing out, right side anticlockwise.
  const la0 = useUpperArm(tracks, p, 'la0', 1, playing, k);
  const la1 = useRotate(tracks, p, 'la1', 1, playing);
  const ra0 = useUpperArm(tracks, p, 'ra0', -1, playing, k);
  const ra1 = useRotate(tracks, p, 'ra1', -1, playing);
  const ll0 = useRotate(tracks, p, 'll0', 1, playing);
  const ll1 = useRotate(tracks, p, 'll1', 1, playing);
  const rl0 = useRotate(tracks, p, 'rl0', -1, playing);
  const rl1 = useRotate(tracks, p, 'rl1', -1, playing);

  const chestW = CHEST_W * k;
  const torsoL = TORSO_L * k;
  const bend = SPINE_BEND * k;
  const headR = HEAD_R * k;
  const headBoxH = headR * 2 + NECK_H * k;

  return (
    <View style={{ width: BOX_W * k, height: size }} pointerEvents="none" accessible={false}>
      <Animated.View
        style={[
          styles.abs,
          {
            left: (HIP_X - 15) * k,
            top: (FLOOR_Y - 2.5) * k,
            width: 30 * k,
            height: 5 * k,
            borderRadius: 15 * k,
            backgroundColor: 'rgba(0,0,0,0.55)',
          },
          shadow,
        ]}
      />
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: [HIP_X * k, HIP_Y * k, 0] }, body]}>
        {/* Legs first, so the hips cover the joints. */}
        <Limb
          k={k}
          x={HIP_X - HIP_OUT}
          y={HIP_Y}
          upper={THIGH}
          lower={SHIN}
          upperW={THIGH_W}
          lowerW={SHIN_W}
          upperStyle={ll0}
          lowerStyle={ll1}
          color={color}
          end="footLeft"
        />
        <Limb
          k={k}
          x={HIP_X + HIP_OUT}
          y={HIP_Y}
          upper={THIGH}
          lower={SHIN}
          upperW={THIGH_W}
          lowerW={SHIN_W}
          upperStyle={rl0}
          lowerStyle={rl1}
          color={color}
          end="footRight"
        />
        <View
          style={[
            styles.abs,
            {
              left: (HIP_X - 9) * k,
              top: (HIP_Y - 7) * k,
              width: 18 * k,
              height: 11 * k,
              borderRadius: 5.5 * k,
              backgroundColor: color,
            },
          ]}
        />

        {/* Lower back: bends at the hips. */}
        <Animated.View
          style={[
            styles.abs,
            {
              left: HIP_X * k - chestW / 2,
              top: HIP_Y * k - torsoL,
              width: chestW,
              height: torsoL,
              transformOrigin: [chestW / 2, torsoL, 0],
            },
            lowerBack,
          ]}>
          <View
            style={[
              styles.abs,
              {
                left: (CHEST_W - WAIST_W) * 0.5 * k,
                top: 10 * k,
                width: WAIST_W * k,
                height: (TORSO_L - 8) * k,
                borderRadius: 6 * k,
                backgroundColor: color,
              },
            ]}
          />

          {/* Upper back: bends again below the chest, and carries the head and arms. */}
          <Animated.View
            style={[
              styles.abs,
              { left: 0, top: 0, width: chestW, height: bend, transformOrigin: [chestW / 2, bend, 0] },
              upperBack,
            ]}>
            <View
              style={[
                styles.abs,
                { left: 0, top: 0, width: chestW, height: CHEST_H * k, borderRadius: 7 * k, backgroundColor: color },
              ]}
            />
            {/* Neck and head, nodding at the base of the neck. */}
            <Animated.View
              style={[
                styles.abs,
                {
                  left: chestW / 2 - headR,
                  top: -headBoxH + 1.5 * k,
                  width: headR * 2,
                  height: headBoxH,
                  transformOrigin: [headR, headBoxH, 0],
                },
                head,
              ]}>
              <View
                style={[
                  styles.abs,
                  {
                    left: headR - 2.8 * k,
                    top: headR * 2 - 2 * k,
                    width: 5.6 * k,
                    height: (NECK_H + 2) * k,
                    borderRadius: 2 * k,
                    backgroundColor: color,
                  },
                ]}
              />
              <View
                style={[
                  styles.abs,
                  { left: 0, top: 0, width: headR * 2, height: headR * 2, borderRadius: headR, backgroundColor: color },
                ]}
              />
            </Animated.View>
            <Limb
              k={k}
              x={SHOULDER_IN}
              y={3}
              upper={UPPER_ARM}
              lower={FOREARM}
              upperW={UPPER_ARM_W}
              lowerW={FOREARM_W}
              upperStyle={la0}
              lowerStyle={la1}
              color={color}
              end="hand"
            />
            <Limb
              k={k}
              x={CHEST_W - SHOULDER_IN}
              y={3}
              upper={UPPER_ARM}
              lower={FOREARM}
              upperW={UPPER_ARM_W}
              lowerW={FOREARM_W}
              upperStyle={ra0}
              lowerStyle={ra1}
              color={color}
              end="hand"
            />
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  abs: {
    position: 'absolute',
  },
});
