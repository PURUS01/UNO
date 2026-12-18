import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/primary-button';
import { ScreenBackground } from '@/components/screen-background';
import { ScreenHeader } from '@/components/screen-header';
import { Colors, Fonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { joinRoom } from '@/lib/online';

const CODE_LENGTH = 4;

export default function JoinRoomScreen() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = code.length === CODE_LENGTH;

  async function join() {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const room = await joinRoom(code);
      router.replace({ pathname: '/room/[code]', params: { code: room.code } });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <ScreenBackground>
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title="Join with code" />
        <KeyboardAvoidingView behavior="padding" style={styles.body}>
          <View style={styles.column}>
            <Text style={styles.label} nativeID="codeLabel">
              Enter the room code your friend shared
            </Text>
            <TextInput
              value={code}
              onChangeText={(t) => {
                setCode(t.replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, CODE_LENGTH));
                setError(null);
              }}
              onSubmitEditing={join}
              autoFocus
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={CODE_LENGTH}
              placeholder="ABCD"
              placeholderTextColor="rgba(255,255,255,0.18)"
              returnKeyType="go"
              selectionColor={Colors.card.yellow}
              accessibilityLabelledBy="codeLabel"
              style={[styles.input, error ? styles.inputError : null]}
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <PrimaryButton title={busy ? 'Joining…' : 'Join room'} onPress={join} disabled={!ready || busy} />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  body: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
  },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.md,
    paddingBottom: Spacing.xl * 2,
  },
  label: {
    fontFamily: Fonts.bodyBold,
    fontSize: 16,
    color: Colors.text,
    textAlign: 'center',
  },
  input: {
    height: 96,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: Colors.line,
    backgroundColor: 'rgba(0,0,0,0.25)',
    fontFamily: Fonts.display,
    fontSize: 56,
    letterSpacing: 16,
    textAlign: 'center',
    color: Colors.text,
  },
  inputError: {
    borderColor: Colors.error,
  },
  error: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    color: Colors.error,
    textAlign: 'center',
  },
});
