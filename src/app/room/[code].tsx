import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { GameView } from '@/components/game/game-view';
import { PrimaryButton } from '@/components/primary-button';
import { Lobby } from '@/components/room/lobby';
import { ScreenBackground } from '@/components/screen-background';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { joinRoom, leaveRoom, sendAction, startGame, type GameAction } from '@/lib/online';
import { useOnlinePlayers } from '@/lib/online-players';
import { useRoom } from '@/lib/use-room';

function Message({ text, onHome }: { text: string; onHome: () => void }) {
  return (
    <SafeAreaView style={styles.center}>
      <Text style={styles.message}>{text}</Text>
      <PrimaryButton title="Home" onPress={onHome} style={styles.homeBtn} />
    </SafeAreaView>
  );
}

export default function RoomScreen() {
  const router = useRouter();
  const { code } = useLocalSearchParams<{ code: string }>();
  const [roomId, setRoomId] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const { userId, room, players, game, hand, emotes, sendEmote } = useRoom(roomId);
  const { setBusy } = useOnlinePlayers();

  // While in a room you are not offered to others as available, and get no invites.
  useEffect(() => {
    setBusy(true);
    return () => setBusy(false);
  }, [setBusy]);

  // Joining is safe to repeat: if you are already in the room it just reconnects.
  useEffect(() => {
    let alive = true;
    joinRoom(String(code))
      .then((r) => alive && setRoomId(r.roomId))
      .catch((e: Error) => alive && setJoinError(e.message));
    return () => {
      alive = false;
    };
  }, [code]);

  const goHome = () => router.replace('/home');

  async function leave() {
    if (roomId) await leaveRoom(roomId).catch(() => {});
    goHome();
  }

  async function act(action: GameAction) {
    if (roomId) await sendAction(roomId, action);
  }

  let content;
  if (joinError) content = <Message text={joinError} onHome={goHome} />;
  else if (room === null) content = <Message text="This room is closed." onHome={goHome} />;
  else if (room?.status === 'finished') {
    // Home also takes you out of the room, so it can be removed once everyone has gone.
    const text = room.host_id === userId ? 'You closed this room.' : 'The host closed this room.';
    content = <Message text={text} onHome={leave} />;
  }
  else if (!room || !userId) {
    content = (
      <View style={styles.center}>
        <ActivityIndicator color={Colors.card.yellow} size="large" />
        <Text style={styles.loading}>Opening room {String(code).toUpperCase()}…</Text>
      </View>
    );
  } else if (room.status === 'lobby') {
    content = (
      <Lobby
        room={room}
        players={players}
        userId={userId}
        onStart={async () => {
          await startGame(room.id);
        }}
        onLeave={leave}
      />
    );
  } else if (game) {
    content = (
      <GameView
        game={game}
        hand={hand}
        userId={userId}
        isHost={room.host_id === userId}
        onAction={act}
        onLeave={leave}
        emotes={emotes}
        onEmote={sendEmote}
      />
    );
  } else {
    content = (
      <View style={styles.center}>
        <ActivityIndicator color={Colors.card.yellow} size="large" />
        <Text style={styles.loading}>Dealing cards…</Text>
      </View>
    );
  }

  return <ScreenBackground>{content}</ScreenBackground>;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  loading: {
    fontFamily: Fonts.bodyBold,
    fontSize: 15,
    color: Colors.textMuted,
  },
  message: {
    fontFamily: Fonts.bodyBold,
    fontSize: 17,
    lineHeight: 24,
    color: Colors.text,
    textAlign: 'center',
  },
  homeBtn: {
    minWidth: 200,
  },
});
