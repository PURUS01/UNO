import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, Keyframe } from 'react-native-reanimated';

import { EmoteFigure } from '@/components/emote-figure';
import { emoteInfo, type Emote } from '@/constants/emotes';
import { Colors, Fonts } from '@/constants/theme';
import { getMyEmotes } from '@/lib/emote-prefs';

type Props = {
  /** Sends the emote; returns false while on cooldown. */
  onPick: (id: Emote) => boolean;
  onClose: () => void;
};

/** Opens with a short, gentle grow: no bounce. */
const wheelIn = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.94 }] },
  100: { opacity: 1, transform: [{ scale: 1 }] },
}).duration(160);

/** Largest wheel; it shrinks to fit narrow screens. */
const MAX_WHEEL = 330;

/**
 * Round emote picker: the player's own emotes (picked in Settings) sit in a ring
 * around a close button in the middle.
 * It stays open after sending; the middle button, a tap outside or Back closes it.
 */
export function EmoteWheel({ onPick, onClose }: Props) {
  const { width } = useWindowDimensions();
  // Read once when the wheel opens, so changes in Settings show next time.
  const [emotes] = useState(getMyEmotes);
  /** The emote just sent: its slot lights up for a moment. */
  const [sent, setSent] = useState<Emote | null>(null);

  useEffect(() => {
    if (!sent) return;
    const t = setTimeout(() => setSent(null), 700);
    return () => clearTimeout(t);
  }, [sent]);
  const wheel = Math.min(MAX_WHEEL, width - 32);
  const cell = Math.round(wheel * 0.2);
  /** Distance from the centre to each emote's centre. */
  const radius = wheel / 2 - cell / 2 - wheel * 0.035;
  const hub = Math.round(wheel * 0.34);

  return (
    <Animated.View entering={FadeIn.duration(140)} exiting={FadeOut.duration(120)} style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close emotes" />

      <Animated.View
        entering={wheelIn}
        style={[styles.wheel, { width: wheel, height: wheel, borderRadius: wheel / 2 }]}>
        {/* Inner ring the emotes sit on. */}
        <View
          pointerEvents="none"
          style={[
            styles.track,
            { width: radius * 2, height: radius * 2, borderRadius: radius, borderWidth: cell * 0.9 },
          ]}
        />

        {emotes.map((id, i) => {
          const angle = (i / emotes.length) * Math.PI * 2 - Math.PI / 2;
          const x = wheel / 2 + Math.cos(angle) * radius - cell / 2;
          const y = wheel / 2 + Math.sin(angle) * radius - cell / 2;
          return (
            <Animated.View
              key={id}
              style={[styles.slot, { left: x, top: y, width: cell, height: cell }]}>
              <Pressable
                onPress={() => {
                  if (onPick(id)) setSent(id);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Send ${emoteInfo(id)?.name ?? id}`}
                style={({ pressed }) => [
                  styles.cell,
                  { width: cell, height: cell, borderRadius: cell / 2 },
                  (pressed || sent === id) && styles.cellPressed,
                ]}>
                <EmoteFigure emote={id} size={cell * 0.86} />
              </Pressable>
            </Animated.View>
          );
        })}

        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close emotes"
          style={({ pressed }) => [
            styles.hub,
            { width: hub, height: hub, borderRadius: hub / 2 },
            pressed && styles.hubPressed,
          ]}>
          <Text style={styles.hubIcon}>×</Text>
          <Text style={styles.hubText}>EMOTES</Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(8,6,24,0.6)',
  },
  wheel: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(30,26,70,0.92)',
    borderWidth: 3,
    borderColor: Colors.card.yellow,
    boxShadow: '0 10px 28px rgba(0,0,0,0.5)',
  },
  track: {
    position: 'absolute',
    borderColor: 'rgba(255,255,255,0.06)',
  },
  slot: {
    position: 'absolute',
  },
  cell: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  cellPressed: {
    backgroundColor: 'rgba(243,182,44,0.35)',
    borderColor: Colors.card.yellow,
    transform: [{ scale: 1.12 }],
  },
  hub: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.bgTop,
    borderWidth: 3,
    borderColor: Colors.card.yellow,
  },
  hubPressed: {
    backgroundColor: Colors.surfaceStrong,
  },
  hubIcon: {
    fontFamily: Fonts.bodyBold,
    fontSize: 30,
    lineHeight: 32,
    color: Colors.text,
  },
  hubText: {
    fontFamily: Fonts.display,
    fontSize: 12,
    letterSpacing: 1.5,
    color: Colors.card.yellow,
  },
});
