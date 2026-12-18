import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenBackground } from '@/components/screen-background';
import { APP_NAME, Colors, Fonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { getProfile } from '@/lib/profile';

export default function HomeScreen() {
  const router = useRouter();
  const [profile] = useState(getProfile);

  if (!profile) return <Redirect href="/welcome" />;

  return (
    <ScreenBackground>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.column} showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeInDown.duration(400)} style={styles.header}>
            <Avatar name={profile.name} color={profile.avatarColor} size={52} />
            <View style={styles.greeting}>
              <Text style={styles.hello}>Welcome back,</Text>
              <Text style={styles.name} numberOfLines={1}>
                {profile.name}
              </Text>
            </View>
            <Pressable
              onPress={() => router.push('/welcome')}
              accessibilityRole="button"
              hitSlop={8}
              style={({ pressed }) => [styles.edit, pressed && styles.editPressed]}>
              <Text style={styles.editText}>Edit</Text>
            </Pressable>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(120).duration(400)} style={styles.hero}>
            <Text style={styles.brand}>{APP_NAME}</Text>
            <Text style={styles.soon}>Create a room and invite your friends.</Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(220).duration(400)} style={styles.actions}>
            <PrimaryButton title="Create room" onPress={() => router.push('/create')} />
            <PrimaryButton title="Join with code" onPress={() => router.push('/join')} variant="ghost" />
            <PrimaryButton title="Card guide" onPress={() => router.push('/cards')} variant="ghost" />
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    paddingHorizontal: Spacing.md,
  },
  column: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingVertical: Spacing.md,
    gap: Spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  greeting: {
    flex: 1,
  },
  hello: {
    fontFamily: Fonts.body,
    fontSize: 14,
    color: Colors.textMuted,
  },
  name: {
    fontFamily: Fonts.display,
    fontSize: 26,
    color: Colors.text,
  },
  edit: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  editPressed: {
    backgroundColor: Colors.surfaceStrong,
  },
  editText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    color: Colors.text,
  },
  hero: {
    flexGrow: 1,
    minHeight: 140,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  brand: {
    fontFamily: Fonts.display,
    fontSize: 44,
    color: Colors.text,
  },
  soon: {
    fontFamily: Fonts.body,
    fontSize: 15,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  actions: {
    gap: Spacing.md - 4,
  },
});
