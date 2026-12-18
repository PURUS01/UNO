import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { PlayingCard } from '@/components/playing-card';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { SPECIAL_CARDS } from '@/game/card-guide';

export const BLANK_RULE_MAX = 60;

type Props = {
  /** Which optional cards are on, by card id (shuffle, skipAll, discardAll, blank, wild6, wild10, swap). */
  enabled: Record<string, boolean>;
  onToggle: (id: string, on: boolean) => void;
  blankRule: string;
  onBlankRuleChange: (text: string) => void;
};

/** Switches for the optional cards when creating a room. */
export function OptionalCards({ enabled, onToggle, blankRule, onBlankRuleChange }: Props) {
  const onCount = SPECIAL_CARDS.filter((c) => enabled[c.id]).length;
  return (
    <View style={styles.panel}>
      <View style={styles.head}>
        <Text style={styles.title}>Optional cards</Text>
        <Text style={styles.count}>{onCount === 0 ? 'All off' : `${onCount} on`}</Text>
      </View>
      <Text style={styles.help}>Only the cards you turn on are added to this room&apos;s deck.</Text>

      {SPECIAL_CARDS.map((c) => {
        const on = !!enabled[c.id];
        return (
          <View key={c.id}>
            <View style={styles.row}>
              <PlayingCard color={c.color} label={c.label} width={34} />
              <View style={styles.text}>
                <Text style={styles.name}>{c.name}</Text>
                <Text style={styles.short}>{c.short}</Text>
              </View>
              <Switch
                value={on}
                onValueChange={(v) => onToggle(c.id, v)}
                trackColor={{ true: Colors.card.yellow, false: Colors.surfaceStrong }}
                thumbColor={Colors.cream}
                accessibilityLabel={c.name}
              />
            </View>
            {c.id === 'blank' && on ? (
              <View style={styles.ruleBox}>
                <Text style={styles.ruleLabel} nativeID="blankRuleLabel">
                  Your rule for the Blank Wild
                </Text>
                <TextInput
                  value={blankRule}
                  onChangeText={onBlankRuleChange}
                  placeholder="e.g. Everyone draws 1 card"
                  placeholderTextColor={Colors.textMuted}
                  maxLength={BLANK_RULE_MAX}
                  selectionColor={Colors.card.yellow}
                  accessibilityLabelledBy="blankRuleLabel"
                  style={styles.ruleInput}
                />
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: Colors.surface,
    borderColor: Colors.line,
    borderWidth: 1,
    borderRadius: 22,
    padding: Spacing.md + 2,
    gap: Spacing.sm + 4,
  },
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  title: {
    fontFamily: Fonts.bodyBold,
    fontSize: 16,
    color: Colors.text,
  },
  count: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.card.yellow,
  },
  help: {
    fontFamily: Fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textMuted,
    marginTop: -4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 4,
  },
  text: {
    flex: 1,
  },
  name: {
    fontFamily: Fonts.bodyBold,
    fontSize: 15,
    color: Colors.text,
  },
  short: {
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 16,
    color: Colors.textMuted,
  },
  ruleBox: {
    marginTop: Spacing.sm,
    marginLeft: 34 + Spacing.sm + 4,
    gap: 6,
  },
  ruleLabel: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: Colors.textMuted,
  },
  ruleInput: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: 'rgba(0,0,0,0.25)',
    paddingHorizontal: 12,
    fontFamily: Fonts.body,
    fontSize: 14,
    color: Colors.text,
  },
});
