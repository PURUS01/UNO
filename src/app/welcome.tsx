import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { AvatarColorPicker } from '@/components/avatar-color-picker';
import { CardFan } from '@/components/card-fan';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenBackground } from '@/components/screen-background';
import { APP_NAME, AvatarColors, Colors, Fonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { getProfile, NAME_MAX, saveProfile, validateName } from '@/lib/profile';

function tap() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
}

export default function WelcomeScreen() {
  const router = useRouter();
  const [saved] = useState(getProfile);
  const [name, setName] = useState(saved?.name ?? '');
  const [color, setColor] = useState<string>(saved?.avatarColor ?? AvatarColors[0]);
  const [touched, setTouched] = useState(false);
  const [moreColors, setMoreColors] = useState(false);
  // Five quick colors; the last slot opens every color (and shows one picked from there).
  const quick = AvatarColors.slice(0, 5);
  const pickedOther = !quick.some((c) => c.toLowerCase() === color.toLowerCase());

  const error = validateName(name);
  const showError = touched && error;

  function submit() {
    setTouched(true);
    if (error) {
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      }
      return;
    }
    saveProfile({ name: name.trim(), avatarColor: color });
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    // Editing from Settings: go back there. First time: on to the home screen.
    if (saved && router.canGoBack()) router.back();
    else router.replace('/home');
  }

  return (
    <ScreenBackground>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView behavior="padding" style={styles.safe}>
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.column}>
              <CardFan />

              <Animated.View entering={FadeInDown.delay(550).duration(500)} style={styles.titleBlock}>
                <Text style={styles.title} accessibilityRole="header">
                  {APP_NAME}
                </Text>
                <Text style={styles.tagline}>Match colors. Match numbers.{'\n'}Beat your friends.</Text>
              </Animated.View>

              <Animated.View entering={FadeInUp.delay(700).duration(500)} style={styles.panel}>
                <Text style={styles.label} nativeID="nameLabel">
                  What should we call you?
                </Text>

                <View style={[styles.inputRow, showError ? styles.inputRowError : null]}>
                  <Avatar name={name} color={color} size={44} />
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    onBlur={() => setTouched(true)}
                    onSubmitEditing={submit}
                    placeholder="Your name"
                    placeholderTextColor={Colors.textMuted}
                    maxLength={NAME_MAX}
                    autoCapitalize="words"
                    autoCorrect={false}
                    autoComplete="name"
                    returnKeyType="go"
                    selectionColor={Colors.card.yellow}
                    accessibilityLabelledBy="nameLabel"
                    style={styles.input}
                  />
                  <Text style={styles.counter}>
                    {name.trim().length}/{NAME_MAX}
                  </Text>
                </View>
                {showError ? <Text style={styles.error}>{error}</Text> : null}

                <Text style={[styles.label, styles.colorLabel]}>Pick your color</Text>
                <View style={styles.swatches}>
                  {quick.map((c) => {
                    const selected = c === color;
                    return (
                      <Pressable
                        key={c}
                        onPress={() => {
                          setColor(c);
                          tap();
                        }}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`Color ${c}`}
                        hitSlop={6}
                        style={[styles.swatchRing, selected && styles.swatchRingOn]}>
                        <View style={[styles.swatch, { backgroundColor: c }]} />
                      </Pressable>
                    );
                  })}
                  <Pressable
                    onPress={() => {
                      setMoreColors(true);
                      tap();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="More colors"
                    hitSlop={6}
                    style={[styles.swatchRing, pickedOther && styles.swatchRingOn]}>
                    {pickedOther ? (
                      <View style={[styles.swatch, { backgroundColor: color }]}>
                        <Text style={styles.moreMark}>+</Text>
                      </View>
                    ) : (
                      <View style={[styles.swatch, styles.rainbow]}>
                        <View style={[styles.quad, { backgroundColor: Colors.card.red }]} />
                        <View style={[styles.quad, { backgroundColor: Colors.card.yellow }]} />
                        <View style={[styles.quad, { backgroundColor: Colors.card.blue }]} />
                        <View style={[styles.quad, { backgroundColor: Colors.card.green }]} />
                        <Text style={[styles.moreMark, styles.moreMarkOver]}>+</Text>
                      </View>
                    )}
                  </Pressable>
                </View>
                <AvatarColorPicker
                  visible={moreColors}
                  color={color}
                  name={name}
                  onPick={(c) => {
                    setColor(c);
                    tap();
                  }}
                  onClose={() => setMoreColors(false)}
                />

                <PrimaryButton title="Let's play" onPress={submit} style={styles.cta} />
                <Text style={styles.note}>No sign-up needed. You can change this later.</Text>
              </Animated.View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.lg,
  },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  titleBlock: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  title: {
    fontFamily: Fonts.display,
    fontSize: 52,
    color: Colors.text,
    letterSpacing: 1,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 0,
  },
  tagline: {
    fontFamily: Fonts.body,
    fontSize: 16,
    lineHeight: 23,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  panel: {
    backgroundColor: Colors.surface,
    borderColor: Colors.line,
    borderWidth: 1,
    borderRadius: 24,
    padding: Spacing.lg - 4,
  },
  label: {
    fontFamily: Fonts.bodyBold,
    fontSize: 15,
    color: Colors.text,
    marginBottom: Spacing.sm + 2,
  },
  colorLabel: {
    marginTop: Spacing.lg,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 4,
    backgroundColor: 'rgba(0,0,0,0.25)',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'transparent',
    paddingLeft: Spacing.sm,
    paddingRight: Spacing.md,
    height: 62,
  },
  inputRowError: {
    borderColor: Colors.error,
  },
  input: {
    flex: 1,
    height: '100%',
    fontFamily: Fonts.bodyBold,
    fontSize: 19,
    color: Colors.text,
  },
  counter: {
    fontFamily: Fonts.body,
    fontSize: 13,
    color: Colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  error: {
    fontFamily: Fonts.body,
    fontSize: 13,
    color: Colors.error,
    marginTop: Spacing.sm,
  },
  swatches: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  swatchRing: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 3,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchRingOn: {
    borderColor: Colors.cream,
  },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rainbow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    overflow: 'hidden',
  },
  quad: {
    width: '50%',
    height: '50%',
  },
  moreMark: {
    fontFamily: Fonts.display,
    fontSize: 22,
    lineHeight: 26,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  moreMarkOver: {
    position: 'absolute',
  },
  cta: {
    marginTop: Spacing.lg + 4,
  },
  note: {
    fontFamily: Fonts.body,
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: Spacing.md,
  },
});
