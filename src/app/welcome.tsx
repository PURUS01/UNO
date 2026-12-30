import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image } from 'expo-image';
import {
  ActivityIndicator,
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
import { AvatarBuddyGroups, buddyFor } from '@/constants/avatar-buddies';
import { APP_NAME, AvatarColors, Colors, Fonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { pickAndUploadPhoto, setMyPhoto, type Photo } from '@/lib/avatar-photo';
import { getProfile, NAME_MAX, saveProfile, validateName } from '@/lib/profile';

/** The last tab, after the buddy sections: upload your own photo. */
const PHOTO_TAB = AvatarBuddyGroups.length;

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
  /** Uploaded photo. Wins over the color and buddy while set. */
  const [photo, setPhoto] = useState<Photo | null>(saved?.photo ?? null);
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  // Open the photo tab if you use a photo, else the tab with your buddy (Animals when none).
  const [buddyTab, setBuddyTab] = useState(() =>
    photo
      ? PHOTO_TAB
      : Math.max(0, AvatarBuddyGroups.findIndex((g) => g.buddies.some((b) => b.color.toLowerCase() === color.toLowerCase()))),
  );

  /** Picking a color or buddy means you want that instead of your photo. */
  function pickColor(c: string) {
    setColor(c);
    setPhoto(null);
    setPhotoError(null);
    tap();
  }

  async function choosePhoto() {
    if (uploading) return;
    setPhotoError(null);
    setUploading(true);
    try {
      const picked = await pickAndUploadPhoto();
      if (picked) {
        setPhoto(picked);
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : 'Could not use that photo.');
    } finally {
      setUploading(false);
    }
  }
  // Five quick colors; the last slot opens every color (and shows one picked from there).
  const quick = AvatarColors.slice(0, 5);
  // A buddy is shown in its own grid, not as an "other color".
  const pickedOther = !photo && !quick.some((c) => c.toLowerCase() === color.toLowerCase()) && !buddyFor(color);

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
    saveProfile({ name: name.trim(), avatarColor: color, photo });
    // Share the new photo with other players (or take the old one down), in the background.
    if (photo?.path !== saved?.photo?.path) setMyPhoto(photo);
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
                  <Avatar name={name} color={color} photo={photo?.url} size={44} />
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
                    const selected = !photo && c === color;
                    return (
                      <Pressable
                        key={c}
                        onPress={() => pickColor(c)}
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
                  onPick={pickColor}
                  onClose={() => setMoreColors(false)}
                />

                <View style={[styles.buddyHead, styles.colorLabel]}>
                  <Text style={[styles.label, styles.buddyHeadLabel]}>Or pick a cute buddy</Text>
                  <Text style={styles.buddyHeadSection} numberOfLines={1}>
                    {buddyTab === PHOTO_TAB ? 'My photo' : AvatarBuddyGroups[buddyTab].title}
                  </Text>
                </View>
                {/* One icon tab per section, so all of them always fit on one row. */}
                <View style={styles.tabs} accessibilityRole="tablist">
                  {AvatarBuddyGroups.map((g, i) => {
                    const on = i === buddyTab;
                    return (
                      <Pressable
                        key={g.title}
                        onPress={() => {
                          setBuddyTab(i);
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
                  <Pressable
                    onPress={() => {
                      setBuddyTab(PHOTO_TAB);
                      tap();
                    }}
                    accessibilityRole="tab"
                    accessibilityLabel="My photo"
                    accessibilityState={{ selected: buddyTab === PHOTO_TAB }}
                    style={({ pressed }) => [
                      styles.tab,
                      buddyTab === PHOTO_TAB && styles.tabOn,
                      pressed && buddyTab !== PHOTO_TAB && styles.tabPressed,
                    ]}>
                    <Text style={[styles.tabIcon, buddyTab !== PHOTO_TAB && styles.tabIconOff]}>📷</Text>
                  </Pressable>
                </View>
                {buddyTab === PHOTO_TAB ? (
                  <View>
                    <View style={styles.photoPane}>
                      <Pressable
                        onPress={choosePhoto}
                        disabled={uploading}
                        accessibilityRole="button"
                        accessibilityLabel={photo ? 'Change your photo' : 'Upload a photo'}
                        style={({ pressed }) => [styles.photoBig, !photo && styles.photoEmpty, pressed && styles.buddyPressed]}>
                        {photo ? (
                          <Image source={{ uri: photo.url }} style={styles.photoImg} contentFit="cover" transition={150} />
                        ) : (
                          <Text style={styles.photoPlus}>📷</Text>
                        )}
                        {uploading ? (
                          <View style={styles.photoBusy}>
                            <ActivityIndicator color="#FFFFFF" />
                          </View>
                        ) : null}
                      </Pressable>
                      <View style={styles.photoSide}>
                        <Text style={styles.photoTitle}>{photo ? 'Looking good!' : 'Use your own photo'}</Text>
                        <Text style={styles.photoHint}>
                          {uploading ? 'Uploading…' : 'Pick one from your phone. Players in your games will see it.'}
                        </Text>
                        <View style={styles.photoButtons}>
                          <Pressable
                            onPress={choosePhoto}
                            disabled={uploading}
                            accessibilityRole="button"
                            style={({ pressed }) => [styles.photoBtn, styles.photoBtnMain, pressed && styles.buddyPressed, uploading && styles.photoBtnOff]}>
                            <Text style={[styles.photoBtnText, styles.photoBtnMainText]}>{photo ? 'Change' : 'Upload photo'}</Text>
                          </Pressable>
                          {photo ? (
                            <Pressable
                              onPress={() => {
                                setPhoto(null);
                                tap();
                              }}
                              disabled={uploading}
                              accessibilityRole="button"
                              accessibilityLabel="Remove your photo"
                              style={({ pressed }) => [styles.photoBtn, pressed && styles.buddyPressed]}>
                              <Text style={styles.photoBtnText}>Remove</Text>
                            </Pressable>
                          ) : null}
                        </View>
                      </View>
                    </View>
                    {photoError ? <Text style={styles.error}>{photoError}</Text> : null}
                  </View>
                ) : (
                <View style={styles.buddies}>
                  {AvatarBuddyGroups[buddyTab].buddies.map((b) => {
                    const selected = !photo && b.color.toLowerCase() === color.toLowerCase();
                    return (
                      <View key={b.color} style={styles.buddyCell}>
                      <Pressable
                        onPress={() => pickColor(b.color)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        accessibilityLabel={b.name}
                        hitSlop={4}
                        style={({ pressed }) => [styles.swatchRing, selected && styles.swatchRingOn, pressed && styles.buddyPressed]}>
                        <View style={[styles.swatch, styles.buddySwatch, { backgroundColor: b.color }]}>
                          <Text style={styles.buddyEmoji}>{b.emoji}</Text>
                        </View>
                      </Pressable>
                      </View>
                    );
                  })}
                </View>
                )}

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
    // Lets the field shrink so the counter beside it stays inside the row.
    minWidth: 0,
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
  buddyHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  buddyHeadLabel: {
    flexShrink: 1,
  },
  buddyHeadSection: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.card.yellow,
  },
  tabs: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    marginBottom: Spacing.md,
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
  /** Always 6 per row (4 even rows), whatever the screen width. */
  buddies: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: Spacing.sm,
  },
  buddyCell: {
    width: `${100 / 6}%`,
    alignItems: 'center',
  },
  buddySwatch: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  buddyEmoji: {
    fontSize: 22,
    lineHeight: 28,
    textAlign: 'center',
    includeFontPadding: false,
  },
  photoPane: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.sm + 4,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  photoBig: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 3,
    borderColor: Colors.cream,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceStrong,
  },
  photoEmpty: {
    borderStyle: 'dashed',
    borderColor: Colors.textMuted,
  },
  photoImg: {
    width: '100%',
    height: '100%',
  },
  photoPlus: {
    fontSize: 30,
    lineHeight: 38,
  },
  photoBusy: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  photoSide: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  photoTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 15,
    color: Colors.text,
  },
  photoHint: {
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 16,
    color: Colors.textMuted,
  },
  photoButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: 4,
  },
  photoBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.surfaceStrong,
  },
  photoBtnMain: {
    backgroundColor: Colors.card.yellow,
    borderColor: Colors.card.yellow,
  },
  photoBtnOff: {
    opacity: 0.5,
  },
  photoBtnText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.text,
  },
  photoBtnMainText: {
    color: '#2A1D00',
  },
  buddyPressed: {
    transform: [{ scale: 0.92 }],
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
