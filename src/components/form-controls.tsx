import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Colors, Fonts, Spacing } from '@/constants/theme';

export function Panel({ children, row }: { children: ReactNode; row?: boolean }) {
  return <View style={[styles.panel, row && styles.panelRow]}>{children}</View>;
}

export function Label({ children, help }: { children: string; help?: string }) {
  return (
    <View style={styles.labelWrap}>
      <Text style={styles.label}>{children}</Text>
      {help ? <Text style={styles.help}>{help}</Text> : null}
    </View>
  );
}

export function Segmented({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: number[];
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <View style={styles.segmented} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable
            key={o}
            onPress={() => onChange(o)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            style={[styles.segment, on && styles.segmentOn]}>
            <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{o}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A small box for typing a whole number. Only digits are accepted. */
export function NumberField({
  value,
  onChangeText,
  label,
  invalid,
  maxLength = 2,
  compact,
}: {
  value: string;
  onChangeText: (text: string) => void;
  label: string;
  invalid?: boolean;
  maxLength?: number;
  /** Narrower box, for use between − and + buttons. */
  compact?: boolean;
}) {
  return (
    <TextInput
      value={value}
      onChangeText={(t) => onChangeText(t.replace(/[^0-9]/g, ''))}
      keyboardType="number-pad"
      inputMode="numeric"
      maxLength={maxLength}
      selectTextOnFocus
      selectionColor={Colors.card.yellow}
      accessibilityLabel={label}
      style={[styles.numberField, compact && styles.numberFieldCompact, invalid && styles.numberFieldInvalid]}
    />
  );
}

/** A number box you can type in, with − and + buttons on either side. */
export function NumberStepperField({
  value,
  onChangeText,
  min,
  max,
  label,
  invalid,
}: {
  value: string;
  onChangeText: (text: string) => void;
  min: number;
  max: number;
  label: string;
  invalid?: boolean;
}) {
  const n = Number(value);
  const known = value !== '' && Number.isInteger(n);
  const step = (delta: number) => {
    // From an empty or out-of-range box, jump to the nearest allowed number.
    const next = known ? Math.min(max, Math.max(min, n + delta)) : delta > 0 ? min : max;
    onChangeText(String(next));
  };
  const button = (title: string, delta: number, disabled: boolean, a11y: string) => (
    <Pressable
      onPress={() => step(delta)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      hitSlop={4}
      style={({ pressed }) => [styles.step, pressed && styles.stepPressed, disabled && styles.stepDisabled]}>
      <Text style={styles.stepText}>{title}</Text>
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {button('−', -1, known && n <= min, `Fewer ${label}`)}
      <NumberField value={value} onChangeText={onChangeText} label={label} invalid={invalid} compact />
      {button('+', 1, known && n >= max, `More ${label}`)}
    </View>
  );
}

export function Stepper({
  value,
  min,
  max,
  onChange,
  label,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  label: string;
}) {
  const button = (title: string, next: number, disabled: boolean, a11y: string) => (
    <Pressable
      onPress={() => onChange(next)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => [styles.step, pressed && styles.stepPressed, disabled && styles.stepDisabled]}>
      <Text style={styles.stepText}>{title}</Text>
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {button('−', value - 1, value <= min, `Fewer ${label}`)}
      <Text style={styles.stepValue}>{value}</Text>
      {button('+', value + 1, value >= max, `More ${label}`)}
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
  panelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  labelWrap: {
    flexShrink: 1,
  },
  label: {
    fontFamily: Fonts.bodyBold,
    fontSize: 16,
    color: Colors.text,
  },
  help: {
    fontFamily: Fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textMuted,
    marginTop: 2,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.25)',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentOn: {
    backgroundColor: Colors.card.yellow,
  },
  segmentText: {
    fontFamily: Fonts.display,
    fontSize: 19,
    color: Colors.textMuted,
  },
  segmentTextOn: {
    color: '#2A1D00',
  },
  numberField: {
    width: 84,
    height: 56,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: Colors.line,
    backgroundColor: 'rgba(0,0,0,0.25)',
    fontFamily: Fonts.display,
    fontSize: 28,
    color: Colors.text,
    textAlign: 'center',
  },
  numberFieldCompact: {
    width: 60,
    height: 48,
    borderRadius: 14,
    fontSize: 24,
  },
  numberFieldInvalid: {
    borderColor: Colors.error,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  step: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceStrong,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  stepPressed: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  stepDisabled: {
    opacity: 0.35,
  },
  stepText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 22,
    color: Colors.text,
  },
  stepValue: {
    fontFamily: Fonts.display,
    fontSize: 30,
    color: Colors.text,
    minWidth: 36,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
});
