import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, LinearTransition } from 'react-native-reanimated';

import { PlayingCard } from '@/components/playing-card';
import { Colors, Fonts } from '@/constants/theme';
import { cardLabel, cardName } from '@/game/rules';
import type { Card } from '@/game/types';

type Props = {
  cards: Card[];
  /** Ids of cards that can be tapped right now (to select or unselect). */
  selectable: Set<number>;
  /** Selected card ids, in the order they will be played. */
  selected: number[];
  myTurn: boolean;
  onTap: (card: Card) => void;
};

const CARD_W = 62;

export function Hand({ cards, selectable, selected, myTurn, onTap }: Props) {
  // Overlap more as the hand grows so most of it fits on screen.
  const overlap = cards.length <= 6 ? -8 : cards.length <= 10 ? -22 : -30;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}>
      {cards.map((card, i) => {
        const order = selected.indexOf(card.id);
        const isSelected = order >= 0;
        const ok = myTurn && (isSelected || selectable.has(card.id));
        return (
          <Animated.View
            key={card.id}
            entering={FadeInUp.duration(250)}
            layout={LinearTransition.duration(200)}
            style={{ marginLeft: i === 0 ? 0 : overlap, zIndex: i }}>
            <Pressable
              onPress={() => onTap(card)}
              disabled={!ok}
              accessibilityRole="button"
              accessibilityLabel={`${cardName(card)}${isSelected ? `, selected ${order + 1}` : ''}`}
              accessibilityState={{ disabled: !ok, selected: isSelected }}
              style={({ pressed }) => [
                styles.slot,
                ok && styles.lifted,
                isSelected && styles.selected,
                myTurn && !ok && styles.dim,
                pressed && styles.pressed,
              ]}>
              <View style={[styles.frame, isSelected && styles.frameOn]}>
                <PlayingCard color={card.color} label={cardLabel(card)} width={CARD_W} />
              </View>
              {isSelected ? (
                <View style={styles.orderBadge}>
                  <Text style={styles.orderText}>{order + 1}</Text>
                </View>
              ) : ok ? (
                <View style={styles.okMark} />
              ) : null}
            </Pressable>
          </Animated.View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    // Room above the cards for the lifted (selected) card, so it never covers the buttons.
    paddingTop: 34,
    paddingBottom: 6,
  },
  slot: {
    alignItems: 'center',
  },
  lifted: {
    transform: [{ translateY: -8 }],
  },
  selected: {
    transform: [{ translateY: -18 }],
  },
  dim: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.85,
  },
  frame: {
    borderRadius: 12,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  frameOn: {
    borderColor: Colors.card.yellow,
    boxShadow: '0 0 12px rgba(243,182,44,0.8)',
  },
  okMark: {
    marginTop: 4,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.card.yellow,
  },
  orderBadge: {
    marginTop: 3,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: Colors.card.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: '#2A1D00',
  },
});
