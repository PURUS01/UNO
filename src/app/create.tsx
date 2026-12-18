import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Label, NumberStepperField, Panel, Stepper } from '@/components/form-controls';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenBackground } from '@/components/screen-background';
import { ScreenHeader } from '@/components/screen-header';
import { Colors, Fonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { decksFor, MAX_START_CARDS, MIN_START_CARDS } from '@/game/deck';
import { MAX_PLAYERS, MIN_PLAYERS } from '@/game/seating';
import { createRoom } from '@/lib/online';

export default function CreateRoomScreen() {
  const router = useRouter();
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [cardsText, setCardsText] = useState('7');
  const [shuffleHands, setShuffleHands] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cards = Number(cardsText);
  const cardsValid = Number.isInteger(cards) && cards >= MIN_START_CARDS && cards <= MAX_START_CARDS;

  async function create() {
    if (!cardsValid) {
      setError(`Cards per player must be ${MIN_START_CARDS} to ${MAX_START_CARDS}.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // The first player to empty their hand wins; targetScore is no longer used.
      const { code } = await createRoom(maxPlayers, { startCards: cards, targetScore: 500, shuffleHands });
      router.replace({ pathname: '/room/[code]', params: { code } });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <ScreenBackground>
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title="Create room" subtitle="Friends join with a 4-letter code" />

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.column}>
            <Panel row>
              <Label help={decksFor(maxPlayers) > 1 ? '7 or more players use two decks.' : 'Including you.'}>
                Players
              </Label>
              <Stepper label="players" value={maxPlayers} min={MIN_PLAYERS} max={MAX_PLAYERS} onChange={setMaxPlayers} />
            </Panel>

            <Panel row>
              <Label help={`Type a number from ${MIN_START_CARDS} to ${MAX_START_CARDS}.`}>Cards per player</Label>
              <NumberStepperField
                label="cards per player"
                min={MIN_START_CARDS}
                max={MAX_START_CARDS}
                value={cardsText}
                onChangeText={(t) => {
                  setCardsText(t);
                  setError(null);
                }}
                invalid={cardsText !== '' && !cardsValid}
              />
            </Panel>

            <Panel row>
              <Label help="Adds one card that collects every hand and deals them out again.">Wild Shuffle Hands</Label>
              <Switch
                value={shuffleHands}
                onValueChange={setShuffleHands}
                trackColor={{ true: Colors.card.yellow, false: Colors.surfaceStrong }}
                thumbColor={Colors.cream}
                accessibilityLabel="Wild Shuffle Hands"
              />
            </Panel>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PrimaryButton title={busy ? 'Creating…' : 'Create room'} onPress={create} disabled={busy} />
        </View>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.md,
  },
  footer: {
    width: '100%',
    maxWidth: MaxContentWidth + Spacing.md * 2,
    alignSelf: 'center',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  error: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    color: Colors.error,
    textAlign: 'center',
  },
});
