import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';

import { Avatar } from '@/components/avatar';
import { EmoteFigure } from '@/components/emote-figure';
import { TurnTimer } from '@/components/table/turn-timer';
import { emoteInfo, type Emote } from '@/constants/emotes';
import { Colors, Fonts } from '@/constants/theme';

export type SeatPlayer = {
  seat: number;
  name: string;
  color: string;
  /** Their user id, to show an uploaded photo. */
  userId?: string;
  /** Your own photo's URL, so it shows even offline. */
  photo?: string | null;
  cardCount: number;
  offline?: boolean;
  /** Short speech bubble, e.g. "Last card!". */
  bubble?: string;
  /** Emote the player just sent. `key` changes with every emote. */
  emote?: { id: Emote; key: number };
};

type Props = {
  player: SeatPlayer;
  size: number;
  isYou: boolean;
  isTurn: boolean;
  isNext: boolean;
  skipped: boolean;
  turnTotalMs: number;
  turnEndsAt: number | null;
  /** Which side of the avatar emotes pop out on. */
  emoteSide?: 'left' | 'right';
  onPress?: () => void;
};

export function PlayerSeat({
  player,
  size,
  isYou,
  isTurn,
  isNext,
  skipped,
  turnTotalMs,
  turnEndsAt,
  emoteSide = 'right',
  onPress,
}: Props) {
  const ring = size + 14;
  const emoteH = Math.max(72, size * 1.6);

  const last = player.cardCount === 1;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${player.name}${isYou ? `, ${player.cardCount} cards` : ''}${last ? ', UNO' : ''}${
        isTurn ? ', playing now' : ''
      }${player.offline ? ', offline' : ''}`}
      style={[styles.wrap, { width: size * 2 }, player.offline && styles.offline]}>
      <View style={[styles.ringBox, { width: ring, height: ring }]}>
        {last && <View style={[styles.unoRing, { width: ring, height: ring, borderRadius: ring / 2 }]} />}
        {isTurn && (
          <>
            <View style={[styles.glow, { width: ring, height: ring, borderRadius: ring / 2 }]} />
            {turnEndsAt !== null && <TurnTimer size={ring} totalMs={turnTotalMs} endsAt={turnEndsAt} />}
          </>
        )}
        <Avatar name={player.name} color={player.color} photo={player.photo} userId={player.userId} size={size} />

        {/* Card counts are private: only your own is shown. Others only show UNO at one card. */}
        {isYou ? (
          <View style={[styles.count, { minWidth: size * 0.46 }]}>
            <Text style={[styles.countText, { fontSize: Math.max(11, size * 0.24) }]}>{player.cardCount}</Text>
          </View>
        ) : null}

        {isNext && !isTurn && <View style={styles.nextDot} />}

        {player.emote ? (
          <Animated.View
            key={player.emote.key}
            entering={FadeIn.duration(180)}
            exiting={FadeOut.duration(250)}
            pointerEvents="none"
            accessibilityLabel={`${isYou ? 'You' : player.name}: ${emoteInfo(player.emote.id)?.name ?? 'emote'}`}
            style={[
              styles.emote,
              { top: (ring - emoteH) / 2 - size * 0.15 },
              emoteSide === 'right' ? { left: ring - 6 } : { right: ring - 6 },
            ]}>
            <EmoteFigure emote={player.emote.id} size={emoteH} />
          </Animated.View>
        ) : null}

        {skipped && (
          <Animated.View entering={ZoomIn.springify()} exiting={FadeOut} style={styles.skip}>
            <Text style={[styles.skipText, { fontSize: size * 0.7 }]}>⊘</Text>
          </Animated.View>
        )}
      </View>

      {player.bubble ? (
        <Animated.View entering={ZoomIn.springify()} exiting={FadeOut} style={styles.bubble}>
          <Text style={styles.bubbleText} numberOfLines={1}>
            {player.bubble}
          </Text>
        </Animated.View>
      ) : null}

      {last && (
        <View style={styles.unoBadge} accessibilityLabel="One card left">
          <Text style={styles.unoText}>UNO!</Text>
        </View>
      )}

      <Text
        numberOfLines={1}
        style={[styles.name, { fontSize: size < 44 ? 11 : 13 }, isTurn && styles.nameTurn]}>
        {isYou ? 'You' : player.name}
      </Text>
      {player.offline && <Text style={styles.offlineText}>offline</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
  },
  offline: {
    opacity: 0.45,
  },
  ringBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    backgroundColor: 'rgba(243,182,44,0.18)',
    boxShadow: '0 0 18px rgba(243,182,44,0.75)',
  },
  count: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 999,
    backgroundColor: Colors.cream,
    alignItems: 'center',
  },
  countText: {
    fontFamily: Fonts.display,
    color: Colors.ink,
    fontVariant: ['tabular-nums'],
  },
  nextDot: {
    position: 'absolute',
    left: 2,
    top: 2,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.card.yellow,
    borderWidth: 2,
    borderColor: Colors.bgBottom,
  },
  skip: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: {
    fontFamily: Fonts.bodyBold,
    color: Colors.card.red,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  /** Emote: the character acting it out, standing beside the avatar. No box around it. */
  emote: {
    position: 'absolute',
    zIndex: 6,
    alignItems: 'center',
    filter: 'drop-shadow(0px 3px 6px rgba(0,0,0,0.6))',
  },
  /** One card left: a red ring and badge so everyone can see who is about to win. */
  unoRing: {
    position: 'absolute',
    borderWidth: 3,
    borderColor: Colors.card.red,
    boxShadow: '0 0 16px rgba(228,67,59,0.9)',
  },
  unoBadge: {
    marginTop: -8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: Colors.card.red,
    borderWidth: 2,
    borderColor: Colors.cream,
  },
  unoText: {
    fontFamily: Fonts.display,
    fontSize: 13,
    letterSpacing: 1,
    color: '#FFFFFF',
  },
  bubble: {
    position: 'absolute',
    top: -24,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: Colors.cream,
    zIndex: 5,
  },
  bubbleText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: Colors.ink,
  },
  name: {
    marginTop: 3,
    fontFamily: Fonts.bodyBold,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  nameTurn: {
    color: Colors.card.yellow,
  },
  offlineText: {
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.textMuted,
  },
});
