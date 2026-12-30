import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

import { EmoteFigure } from '@/components/emote-figure';
import { DefaultEmotes, EmoteGroups, emoteInfo, WHEEL_SIZE, type Emote } from '@/constants/emotes';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { getMyEmotes, saveMyEmotes } from '@/lib/emote-prefs';

const tap = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync();
};

/**
 * Settings section: the player picks up to WHEEL_SIZE emotes for their in-game emote
 * wheel. Saved on this device straight away.
 */
export function EmotePicker() {
  const [mine, setMine] = useState<Emote[]>(getMyEmotes);
  const [tab, setTab] = useState(0);
  /** The last emote tapped: it plays, the rest stand still. */
  const [preview, setPreview] = useState<Emote | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  function update(next: Emote[]) {
    setMine(next);
    saveMyEmotes(next);
    setHint(null);
    tap();
  }

  function remove(id: Emote) {
    if (mine.length <= 1) return setHint('Keep at least one emote on your wheel.');
    update(mine.filter((e) => e !== id));
  }

  function toggle(id: Emote) {
    setPreview(id);
    if (mine.includes(id)) return remove(id);
    if (mine.length >= WHEEL_SIZE) return setHint('Your wheel is full. Tap one above to take it off first.');
    update([...mine, id]);
  }

  const group = EmoteGroups[tab];
  const isDefault = mine.length === DefaultEmotes.length && mine.every((e, i) => e === DefaultEmotes[i]);

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <View style={styles.headText}>
          <Text style={styles.title}>My emotes</Text>
          <Text style={styles.sub}>Pick {WHEEL_SIZE} to use in games. Tap 😊 at the table to send one. Tap any emote to see it move.</Text>
        </View>
        <Text style={styles.count}>
          <Text style={styles.countNow}>{mine.length}</Text>/{WHEEL_SIZE}
        </Text>
      </View>

      {/* Your wheel: tap one to take it off. */}
      <View style={styles.slots}>
        {Array.from({ length: WHEEL_SIZE }, (_, i) => {
          const id = mine[i];
          return (
            <View key={i} style={styles.cell}>
              {id ? (
                <Pressable
                  onPress={() => {
                    setPreview(null);
                    remove(id);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Take ${emoteInfo(id)?.name ?? id} off your wheel`}
                  style={({ pressed }) => [styles.slot, styles.slotFilled, pressed && styles.pressed]}>
                  <Animated.View key={id} entering={ZoomIn.springify().damping(12)}>
                    <EmoteFigure emote={id} size={44} playing={preview === id} />
                  </Animated.View>
                  <View style={styles.removeBadge}>
                    <Text style={styles.removeText}>×</Text>
                  </View>
                </Pressable>
              ) : (
                <View style={[styles.slot, styles.slotEmpty]}>
                  <Text style={styles.slotNumber}>{i + 1}</Text>
                </View>
              )}
            </View>
          );
        })}
      </View>

      {hint ? (
        <Animated.Text entering={FadeIn} style={styles.hint}>
          {hint}
        </Animated.Text>
      ) : null}

      {/* The collection, one tab per group. */}
      <View style={styles.groupHead}>
        <Text style={styles.groupLabel}>All emotes</Text>
        <Text style={styles.groupName}>{group.title}</Text>
      </View>
      <View style={styles.tabs} accessibilityRole="tablist">
        {EmoteGroups.map((g, i) => {
          const on = i === tab;
          return (
            <Pressable
              key={g.title}
              onPress={() => {
                setTab(i);
                tap();
              }}
              accessibilityRole="tab"
              accessibilityLabel={g.title}
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [styles.tab, on && styles.tabOn, pressed && !on && styles.tabPressed]}>
              <Text style={[styles.tabIcon, !on && styles.tabIconOff]}>{g.icon}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.grid}>
        {group.emotes.map((info) => {
          const order = mine.indexOf(info.id);
          const picked = order >= 0;
          return (
            <View key={info.id} style={styles.cardCell}>
              <Pressable
                onPress={() => toggle(info.id)}
                accessibilityRole="checkbox"
                accessibilityLabel={info.name}
                accessibilityState={{ checked: picked }}
                style={({ pressed }) => [styles.card, picked && styles.cardPicked, pressed && styles.pressed]}>
                {/* Only the last one tapped plays, to save battery. */}
                <EmoteFigure emote={info.id} size={76} playing={preview === info.id} />
                <Text style={[styles.cardName, picked && styles.cardNamePicked]} numberOfLines={1}>
                  {info.name}
                </Text>
                {picked ? (
                  <Animated.View entering={ZoomIn} style={styles.orderBadge}>
                    <Text style={styles.orderText}>{order + 1}</Text>
                  </Animated.View>
                ) : null}
              </Pressable>
            </View>
          );
        })}
      </View>

      {!isDefault ? (
        <Pressable
          onPress={() => update([...DefaultEmotes])}
          accessibilityRole="button"
          style={({ pressed }) => [styles.resetBtn, pressed && styles.resetPressed]}>
          <Text style={styles.resetText}>Reset to default</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.sm + 2,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  headText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: Fonts.display,
    fontSize: 22,
    color: Colors.text,
  },
  sub: {
    fontFamily: Fonts.body,
    fontSize: 13,
    color: Colors.textMuted,
  },
  count: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    color: Colors.textMuted,
  },
  countNow: {
    fontFamily: Fonts.display,
    fontSize: 22,
    color: Colors.card.yellow,
  },
  /** 5 per row, whatever the width. */
  slots: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: Spacing.sm,
    paddingVertical: Spacing.sm + 2,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  cell: {
    width: '20%',
    alignItems: 'center',
  },
  slot: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotFilled: {
    backgroundColor: 'rgba(243,182,44,0.12)',
    borderWidth: 2,
    borderColor: Colors.card.yellow,
  },
  slotEmpty: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.22)',
  },
  slotNumber: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    color: 'rgba(255,255,255,0.35)',
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.93 }],
  },
  removeBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.card.red,
    borderWidth: 2,
    borderColor: Colors.bgTop,
  },
  removeText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    lineHeight: 15,
    color: '#FFFFFF',
  },
  hint: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.card.yellow,
    textAlign: 'center',
  },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  groupLabel: {
    fontFamily: Fonts.bodyBold,
    fontSize: 15,
    color: Colors.text,
  },
  groupName: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.card.yellow,
  },
  tabs: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 12,
  },
  tabOn: {
    backgroundColor: Colors.card.yellow,
  },
  tabPressed: {
    backgroundColor: Colors.surfaceStrong,
  },
  tabIcon: {
    fontSize: 20,
    lineHeight: 26,
  },
  tabIconOff: {
    opacity: 0.6,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: Spacing.sm,
  },
  /** 3 cards per row. */
  cardCell: {
    width: '33.333%',
    alignItems: 'center',
  },
  card: {
    width: '94%',
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 8,
    borderRadius: 16,
    backgroundColor: '#0D0B1F',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  cardPicked: {
    borderColor: Colors.card.yellow,
    backgroundColor: '#1C1730',
  },
  cardName: {
    marginTop: 4,
    paddingHorizontal: 4,
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  cardNamePicked: {
    color: Colors.card.yellow,
  },
  orderBadge: {
    position: 'absolute',
    top: -6,
    right: -4,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.card.yellow,
    borderWidth: 2,
    borderColor: Colors.bgTop,
  },
  orderText: {
    fontFamily: Fonts.display,
    fontSize: 11,
    color: '#2A1D00',
  },
  resetBtn: {
    alignSelf: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  resetPressed: {
    backgroundColor: Colors.surfaceStrong,
  },
  resetText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.text,
  },
});
