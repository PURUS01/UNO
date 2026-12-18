import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { CardBack, PlayingCard } from '@/components/playing-card';
import { DealAnimation } from '@/components/table/deal-animation';
import { PlayerSeat, type SeatPlayer } from '@/components/table/player-seat';
import { Colors, Fonts, type CardColor } from '@/constants/theme';
import { avatarSizeFor, nextSeat, relativeSeat, seatPoint, type Direction } from '@/game/seating';

type Props = {
  players: SeatPlayer[];
  mySeat: number;
  turn: number;
  dir: Direction;
  /** Face-up card, or null before the cards are dealt (an empty slot is shown). */
  discard: { color: CardColor; label: string; id: number } | null;
  /** Host only: shows the Shuffle button under the deck. */
  onShufflePress?: () => void;
  shuffleDisabled?: boolean;
  /** Changes each time the deck is shuffled, which plays the shuffle animation (-1: none). */
  shuffleKey?: number;
  /** While set, cards fly from the deck to every seat. `key` restarts the animation. */
  dealing?: { key: number; perSeat: number } | null;
  /** Color to match now; shown as a ring around the discard pile. */
  currentColor: CardColor;
  drawCount: number;
  drawEnabled?: boolean;
  onDrawPress?: () => void;
  skippedSeat: number | null;
  turnTotalMs: number;
  /** Local time when the current turn runs out, or null when no timer should show. */
  turnEndsAt: number | null;
  onSeatPress?: (seat: number) => void;
};

const NAME_SPACE = 30;

export function RoundTable({
  players,
  mySeat,
  turn,
  dir,
  discard,
  dealing,
  onShufflePress,
  shuffleDisabled,
  shuffleKey = -1,
  currentColor,
  drawCount,
  drawEnabled,
  onDrawPress,
  skippedSeat,
  turnTotalMs,
  turnEndsAt,
  onSeatPress,
}: Props) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  const total = players.length;
  const size = avatarSizeFor(total);
  const ring = size + 14;
  const upNext = nextSeat(turn, dir, total);

  const spin = useSharedValue(0);
  useEffect(() => {
    spin.set(withTiming(dir === 1 ? 0 : -360, { duration: 600, easing: Easing.out(Easing.cubic) }));
  }, [dir, spin]);
  const arrowStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.get()}deg` }] }));

  // Shuffle: the deck splits into two halves that slide apart and back together, twice.
  const riffle = useSharedValue(0);
  useEffect(() => {
    if (shuffleKey < 0) return;
    riffle.set(
      withSequence(
        withTiming(1, { duration: 200, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 200, easing: Easing.in(Easing.quad) }),
        withTiming(1, { duration: 200, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 220, easing: Easing.in(Easing.quad) }),
      ),
    );
  }, [shuffleKey, riffle]);
  const pileWidth = Math.min(60, Math.max(40, box.w * 0.13));
  const leftHalf = useAnimatedStyle(() => ({
    transform: [{ translateX: -riffle.get() * pileWidth * 0.55 }, { rotate: `${-riffle.get() * 10}deg` }],
  }));
  const rightHalf = useAnimatedStyle(() => ({
    transform: [{ translateX: riffle.get() * pileWidth * 0.55 }, { rotate: `${riffle.get() * 10}deg` }],
  }));
  const deckShake = useAnimatedStyle(() => ({ transform: [{ scale: 1 - riffle.get() * 0.06 }] }));

  function onLayout(e: LayoutChangeEvent) {
    const { width, height } = e.nativeEvent.layout;
    setBox({ w: width, h: height });
  }

  const oval = {
    cx: box.w / 2,
    cy: box.h / 2,
    rx: Math.max(0, box.w / 2 - size),
    ry: Math.max(0, box.h / 2 - ring / 2 - NAME_SPACE),
  };
  const pileW = Math.min(60, Math.max(40, box.w * 0.13));

  return (
    <View style={styles.table} onLayout={onLayout}>
      {box.w > 0 && (
        <>
          <View
            style={[
              styles.felt,
              {
                width: oval.rx * 2 - size * 0.6,
                height: oval.ry * 2 - size * 0.4,
                left: oval.cx - (oval.rx * 2 - size * 0.6) / 2,
                top: oval.cy - (oval.ry * 2 - size * 0.4) / 2,
              },
            ]}
          />

          <View style={[styles.center, { left: 0, right: 0, top: oval.cy - pileW * 1.05 }]}>
            <View style={styles.piles}>
              <Pressable
                onPress={onDrawPress}
                disabled={!drawEnabled}
                accessibilityRole="button"
                accessibilityLabel={`Draw a card, ${drawCount} left`}
                style={({ pressed }) => [styles.drawPile, drawEnabled && styles.drawReady, pressed && styles.drawPressed]}>
                <View>
                  <Animated.View style={[styles.half, leftHalf]}>
                    <CardBack width={pileW} />
                  </Animated.View>
                  <Animated.View style={[styles.half, rightHalf]}>
                    <CardBack width={pileW} />
                  </Animated.View>
                  <Animated.View style={deckShake}>
                    <CardBack width={pileW} />
                  </Animated.View>
                </View>
                <Text style={styles.drawCount}>{drawCount}</Text>
              </Pressable>
              {discard ? (
                <View
                  style={[
                    styles.colorRing,
                    { borderColor: Colors.card[currentColor], boxShadow: `0 0 16px ${Colors.card[currentColor]}` },
                  ]}>
                  <Animated.View key={discard.id} entering={ZoomIn.duration(260)}>
                    <PlayingCard color={discard.color} label={discard.label} width={pileW} />
                  </Animated.View>
                </View>
              ) : (
                <View style={[styles.colorRing, styles.emptyRing]}>
                  <View style={[styles.emptySlot, { width: pileW, height: pileW * 1.5, borderRadius: pileW * 0.13 }]} />
                </View>
              )}
            </View>
            <View style={styles.infoRow}>
              {/* The color to match now: after a wild card it differs from the card shown. */}
              {discard ? (
                <Animated.View
                  key={currentColor}
                  entering={ZoomIn.springify().damping(12)}
                  accessible
                  accessibilityLabel={`Color to match: ${currentColor}`}
                  style={[
                    styles.colorChip,
                    { backgroundColor: `${Colors.card[currentColor]}33`, borderColor: Colors.card[currentColor] },
                  ]}>
                  <View style={[styles.colorDot, { backgroundColor: Colors.card[currentColor] }]} />
                  <Text style={styles.colorChipText}>
                    {currentColor[0].toUpperCase() + currentColor.slice(1)}
                  </Text>
                </Animated.View>
              ) : null}
              <View style={styles.dirRow}>
                <Animated.Text style={[styles.arrow, arrowStyle]}>{dir === 1 ? '↻' : '↺'}</Animated.Text>
                <Text style={styles.dirText}>{dir === 1 ? 'Clockwise' : 'Counter-clockwise'}</Text>
              </View>
              {/* Host only: shuffle the draw pile. */}
              {onShufflePress ? (
                <Pressable
                  onPress={onShufflePress}
                  disabled={shuffleDisabled}
                  accessibilityRole="button"
                  accessibilityLabel="Shuffle the deck"
                  hitSlop={6}
                  style={({ pressed }) => [styles.shuffleBtn, pressed && styles.shufflePressed, shuffleDisabled && styles.shuffleOff]}>
                  <Text style={styles.shuffleText}>Shuffle deck</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {dealing ? (
            <DealAnimation
              key={dealing.key}
              perSeat={dealing.perSeat}
              cardWidth={pileW}
              // Centre of the draw pile: the piles row is centred, the deck is its left card.
              from={{ x: oval.cx - pileW / 2 - 13, y: oval.cy - pileW * 1.05 + 7 + pileW * 0.75 }}
              seats={players.map((p) => seatPoint(relativeSeat(p.seat, mySeat, total), total, oval))}
            />
          ) : null}

          {players.map((p) => {
            const rel = relativeSeat(p.seat, mySeat, total);
            const pt = seatPoint(rel, total, oval);
            return (
              <View key={p.seat} style={[styles.seat, { left: pt.x - size, top: pt.y - ring / 2 }]}>
                <PlayerSeat
                  player={p}
                  size={size}
                  isYou={p.seat === mySeat}
                  isTurn={p.seat === turn}
                  isNext={p.seat === upNext}
                  skipped={p.seat === skippedSeat}
                  turnTotalMs={turnTotalMs}
                  turnEndsAt={turnEndsAt}
                  onPress={() => onSeatPress?.(p.seat)}
                />
              </View>
            );
          })}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  table: {
    width: '100%',
    height: '100%',
  },
  felt: {
    position: 'absolute',
    borderRadius: 9999,
    backgroundColor: 'rgba(47,126,227,0.10)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.08)',
    boxShadow: 'inset 0 0 40px rgba(0,0,0,0.35)',
  },
  center: {
    position: 'absolute',
    alignItems: 'center',
    gap: 14,
  },
  piles: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  drawPile: {
    padding: 4,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: 'transparent',
    alignItems: 'center',
  },
  drawReady: {
    borderColor: Colors.cream,
    boxShadow: '0 0 14px rgba(251,246,236,0.55)',
  },
  drawPressed: {
    transform: [{ scale: 0.96 }],
  },
  drawCount: {
    position: 'absolute',
    bottom: -10,
    paddingHorizontal: 6,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: Colors.bgBottom,
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  half: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  shuffleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(243,182,44,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(243,182,44,0.5)',
  },
  shufflePressed: {
    backgroundColor: 'rgba(243,182,44,0.3)',
  },
  shuffleOff: {
    opacity: 0.4,
  },
  shuffleText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: Colors.card.yellow,
  },
  colorChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 6,
    paddingRight: 11,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  colorDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: Colors.cream,
  },
  colorChipText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: Colors.text,
  },
  emptyRing: {
    borderColor: 'transparent',
  },
  emptySlot: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.25)',
  },
  colorRing: {
    padding: 4,
    borderRadius: 12,
    borderWidth: 3,
  },
  dirRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  arrow: {
    fontFamily: Fonts.bodyBold,
    fontSize: 20,
    color: Colors.card.yellow,
  },
  dirText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.textMuted,
  },
  seat: {
    position: 'absolute',
  },
});
