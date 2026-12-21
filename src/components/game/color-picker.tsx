import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GameModal } from '@/components/game/game-modal';
import { PrimaryButton } from '@/components/primary-button';
import { Colors, Fonts } from '@/constants/theme';
import { COLORS, type Color } from '@/game/types';

type Props = {
  visible: boolean;
  onPick: (color: Color) => void;
  /** Leave out when a color must be picked (no Cancel button then). */
  onCancel?: () => void;
  /** Shown under the title, e.g. why the player is picking now. */
  message?: string;
};

export function ColorPicker({ visible, onPick, onCancel, message }: Props) {
  return (
    <GameModal visible={visible} title="Pick a color" message={message} onRequestClose={onCancel}>
      <View style={styles.grid}>
        {COLORS.map((c) => (
          <Pressable
            key={c}
            onPress={() => onPick(c)}
            accessibilityRole="button"
            accessibilityLabel={c}
            style={({ pressed }) => [styles.swatch, { backgroundColor: Colors.card[c] }, pressed && styles.pressed]}>
            <Text style={styles.label}>{c[0].toUpperCase() + c.slice(1)}</Text>
          </Pressable>
        ))}
      </View>
      {onCancel ? <PrimaryButton title="Cancel" variant="ghost" onPress={onCancel} /> : null}
    </GameModal>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  swatch: {
    flexBasis: '47%',
    flexGrow: 1,
    height: 76,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    transform: [{ scale: 0.97 }],
  },
  label: {
    fontFamily: Fonts.display,
    fontSize: 20,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 0,
  },
});
