import type { ReactNode } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { Colors, Fonts, Spacing } from '@/constants/theme';

type Props = {
  visible: boolean;
  title: string;
  message?: string;
  onRequestClose?: () => void;
  children: ReactNode;
};

/** Centered dialog used for the color picker, round results and leave confirmation. */
export function GameModal({ visible, title, message, onRequestClose, children }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onRequestClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        <Animated.View entering={ZoomIn.duration(220)} style={styles.dialog}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {message ? <Text style={styles.message}>{message}</Text> : null}
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10,8,24,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
  },
  dialog: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#221E45',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  title: {
    fontFamily: Fonts.display,
    fontSize: 28,
    color: Colors.text,
    textAlign: 'center',
  },
  message: {
    fontFamily: Fonts.body,
    fontSize: 15,
    lineHeight: 21,
    color: Colors.textMuted,
    textAlign: 'center',
  },
});
