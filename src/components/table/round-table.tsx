import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { CardBack, PlayingCard } from '@/components/playing-card';
import { PlayerSeat, type SeatPlayer } from '@/components/table/player-seat';
import { Colors, Fonts, type CardColor } from '@/constants/theme';
import { avatarSizeFor, nextSeat, relativeSeat, seatPoint, type Direction } from '@/game/seating';

type Props = {
  players: SeatPlayer[];
  mySeat: number;
  turn: number;
  dir: Direction;
  discard: { color: CardColor; label: string; id: number };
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
                <CardBack width={pileW} />
                <Text style={styles.drawCount}>{drawCount}</Text>
              </Pressable>
              <View style={[styles.colorRing, { borderColor: Colors.card[currentColor] }]}>
                <Animated.View key={discard.id} entering={ZoomIn.duration(220)}>
                  <PlayingCard color={discard.color} label={discard.label} width={pileW} />
                </Animated.View>
              </View>
            </View>
            <View style={styles.dirRow}>
              <Animated.Text style={[styles.arrow, arrowStyle]}>{dir === 1 ? '↻' : '↺'}</Animated.Text>
              <Text style={styles.dirText}>{dir === 1 ? 'Clockwise' : 'Counter-clockwise'}</Text>
            </View>
          </View>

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
