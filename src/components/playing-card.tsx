import { memo } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { Colors, Fonts, type CardColor } from '@/constants/theme';

type Props = {
  color: CardColor;
  /** What to print on the card: '7', '+2', '⊘', '⇄', 'W', '+4'. */
  label: string;
  width?: number;
  style?: ViewStyle;
};

// Memoized: a hand re-renders on every move at the table, but its cards rarely change.
export const PlayingCard = memo(function PlayingCard({ color, label, width = 80, style }: Props) {
  const height = width * 1.5;
  const fill = Colors.card[color];
  const isWild = color === 'wild';
  // Longer labels get a smaller centre so they stay inside the oval.
  const midScale = label.length >= 3 ? 0.3 : label.length === 2 ? 0.4 : 0.46;
  const cornerScale = label.length >= 3 ? 0.14 : 0.2;

  return (
    <View
      style={[
        styles.card,
        {
          width,
          height,
          backgroundColor: fill,
          borderRadius: width * 0.13,
          borderWidth: width * 0.055,
        },
        style,
      ]}>
      <View
        style={[
          styles.oval,
          { width: width * 0.78, height: height * 0.72, borderRadius: width },
          isWild ? styles.ovalWild : { backgroundColor: Colors.cream },
        ]}>
        {isWild && (
          <View style={styles.quads}>
            <View style={[styles.quad, { backgroundColor: Colors.card.red }]} />
            <View style={[styles.quad, { backgroundColor: Colors.card.yellow }]} />
            <View style={[styles.quad, { backgroundColor: Colors.card.blue }]} />
            <View style={[styles.quad, { backgroundColor: Colors.card.green }]} />
          </View>
        )}
      </View>
      <Text
        style={[
          styles.mid,
          { fontSize: width * midScale, color: isWild ? Colors.cream : fill },
          isWild && styles.midShadow,
        ]}>
        {label}
      </Text>
      <Text style={[styles.corner, styles.tl, { fontSize: width * cornerScale }]}>{label}</Text>
      <Text style={[styles.corner, styles.br, { fontSize: width * cornerScale }]}>{label}</Text>
    </View>
  );
});

/** Face-down card, used for the draw pile and other players' hands. */
export const CardBack = memo(function CardBack({ width = 80, style }: { width?: number; style?: ViewStyle }) {
  const height = width * 1.5;
  return (
    <View
      style={[
        styles.card,
        {
          width,
          height,
          backgroundColor: Colors.ink,
          borderRadius: width * 0.13,
          borderWidth: width * 0.055,
        },
        style,
      ]}>
      <View
        style={[
          styles.oval,
          { width: width * 0.78, height: height * 0.72, borderRadius: width, backgroundColor: Colors.card.red },
        ]}
      />
      <Text style={[styles.backMark, { fontSize: width * 0.2 }]}>UNO</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  backMark: {
    fontFamily: Fonts.display,
    color: Colors.card.yellow,
    transform: [{ rotate: '-28deg' }],
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 0,
  },
  card: {
    borderColor: Colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    boxShadow: '0 8px 18px rgba(0,0,0,0.35)',
  },
  oval: {
    position: 'absolute',
    transform: [{ rotate: '-28deg' }],
    overflow: 'hidden',
  },
  ovalWild: {
    backgroundColor: Colors.ink,
  },
  quads: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  quad: {
    width: '50%',
    height: '50%',
  },
  mid: {
    fontFamily: Fonts.display,
    textShadowColor: 'rgba(0,0,0,0.18)',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 0,
  },
  midShadow: {
    textShadowColor: 'rgba(0,0,0,0.5)',
  },
  corner: {
    position: 'absolute',
    fontFamily: Fonts.display,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 0,
  },
  tl: {
    top: '5%',
    left: '9%',
  },
  br: {
    bottom: '5%',
    right: '9%',
    transform: [{ rotate: '180deg' }],
  },
});
