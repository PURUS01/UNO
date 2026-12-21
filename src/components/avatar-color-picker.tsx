import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { GameModal } from '@/components/game/game-modal';
import { PrimaryButton } from '@/components/primary-button';
import { AllAvatarColors, Colors, Fonts, Spacing } from '@/constants/theme';

type Props = {
  visible: boolean;
  /** The color chosen now. */
  color: string;
  /** Shows the player's initial in the preview. */
  name: string;
  onPick: (color: string) => void;
  onClose: () => void;
};

/** A grid of avatar colors, with a preview of the avatar in the chosen one. */
export function AvatarColorPicker({ visible, color, name, onPick, onClose }: Props) {
  return (
    <GameModal visible={visible} title="Pick your color" onRequestClose={onClose}>
      <View style={styles.preview}>
        <Avatar name={name || '?'} color={color} size={64} />
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
        {AllAvatarColors.map((c) => {
          const selected = c.toLowerCase() === color.toLowerCase();
          return (
            <Pressable
              key={c}
              onPress={() => onPick(c)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`Color ${c}`}
              hitSlop={4}
              style={[styles.ring, selected && styles.ringOn]}>
              <View style={[styles.swatch, { backgroundColor: c }]}>
                {selected ? <Text style={styles.tick}>✓</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
      <PrimaryButton title="Done" onPress={onClose} />
    </GameModal>
  );
}

const styles = StyleSheet.create({
  preview: {
    alignItems: 'center',
  },
  scroll: {
    maxHeight: 330,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  ring: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 3,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringOn: {
    borderColor: Colors.cream,
  },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tick: {
    fontFamily: Fonts.bodyBold,
    fontSize: 16,
    color: '#FFFFFF',
  },
});
