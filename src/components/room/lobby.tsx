import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { GameModal } from '@/components/game/game-modal';
import { PrimaryButton } from '@/components/primary-button';
import { ScreenHeader } from '@/components/screen-header';
import { APP_NAME, Colors, Fonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { SPECIAL_CARDS } from '@/game/card-guide';
import type { Room, RoomPlayer } from '@/lib/online';
import { INVITE_MS, useOnlinePlayers } from '@/lib/online-players';

type Props = {
  room: Room;
  players: RoomPlayer[];
  userId: string;
  onStart: () => Promise<void>;
  onLeave: () => void;
};

const MIN_TO_START = 2;

export function Lobby({ room, players, userId, onStart, onLeave }: Props) {
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const { available, sendInvite } = useOnlinePlayers();
  /** Players invited recently (user id → when), shown as "Invited" until the invite expires. */
  const [invited, setInvited] = useState<Record<string, number>>({});
  const inRoom = new Set(players.map((p) => p.user_id));
  const canInvite = available.filter((p) => !inRoom.has(p.userId));
  const roomFull = players.length >= room.max_players;

  useEffect(() => {
    const times = Object.values(invited);
    if (times.length === 0) return;
    const wait = Math.min(...times) + INVITE_MS - Date.now();
    const t = setTimeout(() => {
      setInvited((prev) => Object.fromEntries(Object.entries(prev).filter(([, at]) => Date.now() - at < INVITE_MS)));
    }, Math.max(0, wait));
    return () => clearTimeout(t);
  }, [invited]);

  function inviteOnline(userIdToInvite: string) {
    sendInvite(userIdToInvite, room.code);
    setInvited((prev) => ({ ...prev, [userIdToInvite]: Date.now() }));
  }
  const isHost = room.host_id === userId;
  const others = players.length > 1;
  const enough = players.length >= MIN_TO_START;
  const s = room.settings;
  const optionalOn = SPECIAL_CARDS.filter((c) =>
    c.id === 'shuffle' ? s.shuffleHands : !!s.extras?.[c.id as keyof NonNullable<typeof s.extras>],
  ).map((c) => c.name);

  async function start() {
    setStarting(true);
    setError(null);
    try {
      await onStart();
    } catch (e) {
      setError((e as Error).message);
      setStarting(false);
    }
  }

  function invite() {
    Share.share({
      message: `Join my ${APP_NAME} game! Open the app, tap "Join room" and enter: ${room.code}`,
    }).catch(() => {});
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title="Lobby"
        // The host leaving closes the room, so ask first when friends have joined.
        onBack={isHost && others ? () => setClosing(true) : onLeave}
        backLabel={isHost ? 'Close room' : 'Leave room'}
        icon="×"
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.column}>
          <Animated.View entering={FadeInDown.duration(350)} style={styles.codeCard}>
            <Text style={styles.codeLabel}>Room code</Text>
            <View style={styles.codeRow} accessible accessibilityLabel={`Room code ${room.code.split('').join(' ')}`}>
              {room.code.split('').map((ch, i) => (
                <View key={i} style={styles.codeChar}>
                  <Text style={styles.codeText}>{ch}</Text>
                </View>
              ))}
            </View>
            <PrimaryButton title="Invite friends" variant="ghost" onPress={invite} style={styles.invite} />
          </Animated.View>

          <View style={styles.rules}>
            <Text style={styles.rule}>{s.startCards} cards each</Text>
            <Text style={styles.dot}>·</Text>
            <Text style={styles.rule}>First to empty their hand wins</Text>
          </View>
          {optionalOn.length > 0 ? (
            <Text style={styles.optional}>Optional cards: {optionalOn.join(', ')}</Text>
          ) : null}
          {s.extras?.blank && s.blankRule ? (
            <Text style={styles.optional}>Blank Wild rule: “{s.blankRule}”</Text>
          ) : null}

          <View style={styles.listHead}>
            <Text style={styles.listTitle}>Players</Text>
            <Text style={styles.count}>
              {players.length} / {room.max_players}
            </Text>
          </View>

          <View style={styles.list}>
            {players.map((p) => (
              <Animated.View key={p.user_id} entering={FadeInDown.duration(300)} layout={LinearTransition} style={styles.player}>
                <Avatar name={p.name} color={p.avatar_color} userId={p.user_id} size={44} />
                <Text style={styles.playerName} numberOfLines={1}>
                  {p.name}
                  {p.user_id === userId ? <Text style={styles.you}>  (you)</Text> : null}
                </Text>
                {p.user_id === room.host_id ? (
                  <View style={styles.hostBadge}>
                    <Text style={styles.hostText}>HOST</Text>
                  </View>
                ) : null}
              </Animated.View>
            ))}
            {Array.from({ length: Math.max(0, room.max_players - players.length) }, (_, i) => (
              <View key={`empty-${i}`} style={[styles.player, styles.empty]}>
                <View style={styles.emptyAvatar} />
                <Text style={styles.emptyText}>Waiting for a friend…</Text>
              </View>
            ))}
          </View>

          {/* Players with the app open right now: invite them straight into this room. */}
          {!roomFull ? (
            <>
              <View style={styles.listHead}>
                <Text style={styles.listTitle}>Players online</Text>
              </View>
              {canInvite.length === 0 ? (
                <Text style={styles.onlineEmpty}>No one else is online right now. Share the code instead.</Text>
              ) : (
                <View style={styles.list}>
                  {canInvite.map((p) => {
                    const sent = invited[p.userId] !== undefined;
                    return (
                      <Animated.View key={p.userId} entering={FadeInDown.duration(300)} layout={LinearTransition} style={styles.player}>
                        <Avatar name={p.name} color={p.color} userId={p.userId} size={40} />
                        <Text style={styles.playerName} numberOfLines={1}>
                          {p.name}
                        </Text>
                        <Pressable
                          onPress={() => inviteOnline(p.userId)}
                          disabled={sent}
                          accessibilityRole="button"
                          accessibilityLabel={sent ? `${p.name} invited` : `Invite ${p.name}`}
                          hitSlop={6}
                          style={({ pressed }) => [styles.inviteBtn, sent && styles.inviteBtnSent, pressed && styles.inviteBtnPressed]}>
                          <Text style={[styles.inviteText, sent && styles.inviteTextSent]}>{sent ? 'Invited' : 'Invite'}</Text>
                        </Pressable>
                      </Animated.View>
                    );
                  })}
                </View>
              )}
            </>
          ) : null}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {isHost ? (
          <PrimaryButton
            title={starting ? 'Starting…' : enough ? 'Start game' : 'Need 2 players to start'}
            onPress={start}
            disabled={!enough || starting}
          />
        ) : (
          <Text style={styles.waiting}>Waiting for the host to start the game…</Text>
        )}
      </View>

      <GameModal
        visible={closing}
        title="Close the room?"
        message="You are the host. If you leave, the room closes and everyone goes back home."
        onRequestClose={() => setClosing(false)}>
        <PrimaryButton title="Stay" onPress={() => setClosing(false)} />
        <PrimaryButton
          title="Close room"
          variant="ghost"
          onPress={() => {
            setClosing(false);
            onLeave();
          }}
        />
      </GameModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.lg,
  },
  column: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.md,
  },
  codeCard: {
    alignItems: 'center',
    gap: Spacing.sm + 4,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.md,
    borderRadius: 24,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  codeLabel: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: Colors.textMuted,
  },
  codeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  codeChar: {
    width: 60,
    height: 76,
    borderRadius: 16,
    backgroundColor: Colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 5px 0 rgba(0,0,0,0.3)',
  },
  codeText: {
    fontFamily: Fonts.display,
    fontSize: 44,
    color: Colors.ink,
  },
  invite: {
    alignSelf: 'stretch',
    marginTop: Spacing.xs,
  },
  rules: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  rule: {
    fontFamily: Fonts.body,
    fontSize: 13,
    color: Colors.textMuted,
  },
  optional: {
    fontFamily: Fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.card.yellow,
    textAlign: 'center',
    marginTop: -Spacing.sm,
  },
  dot: {
    fontFamily: Fonts.body,
    fontSize: 13,
    color: Colors.textMuted,
  },
  listHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: Spacing.sm,
  },
  listTitle: {
    fontFamily: Fonts.display,
    fontSize: 22,
    color: Colors.text,
  },
  count: {
    fontFamily: Fonts.display,
    fontSize: 20,
    color: Colors.card.yellow,
    fontVariant: ['tabular-nums'],
  },
  list: {
    gap: Spacing.sm,
  },
  player: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.sm + 2,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  playerName: {
    flex: 1,
    fontFamily: Fonts.bodyBold,
    fontSize: 17,
    color: Colors.text,
  },
  you: {
    fontFamily: Fonts.body,
    fontSize: 14,
    color: Colors.textMuted,
  },
  hostBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(243,182,44,0.18)',
  },
  hostText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    letterSpacing: 1,
    color: Colors.card.yellow,
  },
  empty: {
    borderStyle: 'dashed',
    backgroundColor: 'transparent',
  },
  emptyAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.line,
  },
  emptyText: {
    fontFamily: Fonts.body,
    fontSize: 15,
    color: Colors.textMuted,
  },
  onlineEmpty: {
    fontFamily: Fonts.body,
    fontSize: 14,
    color: Colors.textMuted,
  },
  inviteBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: Colors.card.yellow,
  },
  inviteBtnSent: {
    backgroundColor: Colors.surfaceStrong,
  },
  inviteBtnPressed: {
    opacity: 0.8,
  },
  inviteText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    color: '#2A1D00',
  },
  inviteTextSent: {
    color: Colors.textMuted,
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
  waiting: {
    fontFamily: Fonts.bodyBold,
    fontSize: 15,
    color: Colors.textMuted,
    textAlign: 'center',
    paddingVertical: Spacing.md,
  },
  error: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    color: Colors.error,
    textAlign: 'center',
  },
});
