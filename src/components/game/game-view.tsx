import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ColorPicker } from '@/components/game/color-picker';
import { EmoteWheel } from '@/components/game/emote-wheel';
import { GameModal } from '@/components/game/game-modal';
import { Hand } from '@/components/game/hand';
import { PrimaryButton } from '@/components/primary-button';
import type { SeatPlayer } from '@/components/table/player-seat';
import { RoundTable } from '@/components/table/round-table';
import type { Emote } from '@/constants/emotes';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { dealAnimationMs, dealSpritesPerSeat } from '@/game/deck';
import { canPutDown, cardLabel, isPowerCard, sameKind, stackHint as stackHintFor } from '@/game/rules';
import { nextSeat, relativeSeat } from '@/game/seating';
import { COLORS, type Card, type Color } from '@/game/types';
import type { GameAction, HandRow } from '@/lib/online';
import { getProfile } from '@/lib/profile';
import { announceUno } from '@/lib/sounds';
import type { LiveGame, ShownEmote } from '@/lib/use-room';

const TURN_MS = 30000;
const BUBBLE_MS = 1700;
/** The Blank Wild rule stays up longer so everyone can read it. */
const BLANK_RULE_MS = 4500;
const VALUE_ORDER = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', 'draw2', 'wild', 'wild4', 'shuffle'];
const COLOR_ORDER = [...COLORS, 'wild'];

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** Stand-in for the face-up card before the deal, so card checks never see null. */
const NO_CARD: Card = { id: -1, color: 'red', value: '0' };

type Props = {
  game: LiveGame;
  hand: HandRow | null;
  userId: string;
  isHost: boolean;
  onAction: (action: GameAction) => Promise<void>;
  onLeave: () => void;
  /** Emotes showing right now, by player id. */
  emotes?: Record<string, ShownEmote>;
  /** Sends an emote; false while on cooldown. Without it there is no emote button. */
  onEmote?: (id: Emote) => boolean;
};

export function GameView({ game, hand, userId, isHost, onAction, onLeave, emotes, onEmote }: Props) {
  const [emoteTray, setEmoteTray] = useState(false);
  const [myPhoto] = useState(() => getProfile()?.photo?.url);
  const s = game.row.state;
  const [picking, setPicking] = useState<Card | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; id: number } | null>(null);
  const [fadedEventId, setFadedEventId] = useState(-1);
  /** Turn in which this player chose "Use power card" when +2/+4 cards were passed to them. */
  const [stackTurnId, setStackTurnId] = useState(-1);
  /** Wild Swap Hands: color chosen, now waiting for the player to swap with. */
  const [swapColor, setSwapColor] = useState<Color | null>(null);
  /** Cards picked to put down together (in order); only valid during the turn they were picked. */
  const [selection, setSelection] = useState<{ turnId: number; ids: number[] }>({ turnId: -1, ids: [] });
  /** The deal (eventId) whose animation has finished; play starts after it. */
  const [dealShownId, setDealShownId] = useState(-1);

  const mySeat = s.players.findIndex((p) => p.id === userId);
  const me = s.players[mySeat];
  const live = s.phase === 'turn' || s.phase === 'drawn' || s.phase === 'played';
  const ready = s.phase === 'ready';
  // Just dealt: cards fly round the table before anyone can play.
  const justDealt = s.events.some((e) => e.type === 'roundStart');
  const dealing = justDealt && dealShownId !== s.eventId;
  const dealMs = dealAnimationMs(s.players.length, s.settings.startCards);
  const top = s.top ?? NO_CARD;
  const canPass = (s.phase === 'drawn' || s.phase === 'played') && !s.awaitingColor;
  const myTurn = live && s.turn === mySeat && !dealing;
  const cards = [...(hand?.cards ?? [])].sort(
    (a, b) =>
      COLOR_ORDER.indexOf(a.color) - COLOR_ORDER.indexOf(b.color) ||
      VALUE_ORDER.indexOf(a.value) - VALUE_ORDER.indexOf(b.value),
  );
  const handCards = hand?.cards ?? [];
  const pendingDraw = s.pendingDraw ?? 0;
  const ctx = {
    color: s.color,
    top,
    phase: s.phase,
    turnValue: s.turnValue ?? null,
    pendingDraw,
    pendingMin: s.pendingMin ?? 0,
  };
  // +2/+4 cards were passed to whoever has the turn: they take them or stack.
  const facingCards = live && s.phase === 'turn' && pendingDraw > 0;
  const stackHint = stackHintFor(s.pendingMin ?? 0);
  const playable = new Set<number>();
  if (myTurn && !busy) {
    // After drawing: any matching card. After playing: more cards of the same kind.
    // Facing +2/+4: only the power cards that may be stacked.
    for (const c of handCards) {
      if (canPutDown(c, handCards, ctx)) playable.add(c.id);
    }
  }
  // Facing +2/+4, the player first chooses: take the cards, or use a power card.
  // Cards stay locked until they pick "Use power card".
  const facingMe = myTurn && facingCards;
  const choosingStack = facingMe && stackTurnId === s.turnId;
  const stackOptions = facingMe ? handCards.filter((c) => canPutDown(c, handCards, ctx)).length : 0;
  if (facingMe && !choosingStack) playable.clear();
  // Selected cards: the first must be playable now, the rest the same number or symbol.
  const selected =
    myTurn && selection.turnId === s.turnId ? selection.ids.filter((id) => handCards.some((c) => c.id === id)) : [];
  const firstSelected = handCards.find((c) => c.id === selected[0]);
  const selectable = new Set<number>();
  if (myTurn && !busy) {
    if (firstSelected) {
      // Only number cards can be grouped; a power card is always played on its own.
      if (!isPowerCard(firstSelected.value)) {
        for (const c of handCards) {
          if (!selected.includes(c.id) && sameKind(c.value, firstSelected.value)) selectable.add(c.id);
        }
      }
    } else {
      for (const id of playable) selectable.add(id);
    }
  }
  const lastPass = [...s.events].reverse().find((e) => e.type === 'pass');
  const passer = lastPass && lastPass.type === 'pass' ? s.players[lastPass.seat]?.name : null;

  async function act(action: GameAction) {
    setBusy(true);
    try {
      await onAction(action);
    } catch (e) {
      setError((prev) => ({ text: (e as Error).message, id: (prev?.id ?? 0) + 1 }));
    } finally {
      setBusy(false);
    }
  }

  /* ---------- report an expired turn (the server checks the clock) ---------- */
  useEffect(() => {
    if (!live || game.turnEndsAt === null || mySeat < 0) return;
    // The player whose turn it is reports first; others follow in case they are offline.
    const distance = relativeSeat(mySeat, s.turn, s.players.length);
    // Seats the computer covers have no phone to report for them, so others report quickly.
    const extra = s.players[s.turn].isBot ? 300 + distance * 150 : distance === 0 ? 300 : 1200 + distance * 250;
    const t = setTimeout(() => {
      onAction({ type: 'timeout' }).catch(() => {});
    }, Math.max(0, game.turnEndsAt - Date.now()) + extra);
    return () => clearTimeout(t);
  }, [live, game.turnEndsAt, s.turn, s.players, mySeat, onAction]);

  /* ---------- buzz when it becomes your turn ---------- */
  useEffect(() => {
    if (myTurn && Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }, [s.turnId, myTurn]);

  /* ---------- end the dealing animation, then the cards show and play starts ---------- */
  useEffect(() => {
    if (!justDealt) return;
    const id = s.eventId;
    const t = setTimeout(() => setDealShownId(id), dealMs);
    return () => clearTimeout(t);
  }, [justDealt, s.eventId, dealMs]);

  /* ---------- say "<name>, UNO!" out loud when someone gets down to one card ---------- */
  // Only for moves made while watching, not for the last move shown when the screen opens.
  const spokenEventId = useRef(s.eventId);
  useEffect(() => {
    if (s.eventId <= spokenEventId.current) return;
    spokenEventId.current = s.eventId;
    const seats = [...new Set(s.events.filter((e) => e.type === 'lastCall').map((e) => e.seat))];
    if (seats.length === 0) return;
    const names = seats.map((seat) => (seat === mySeat ? null : (s.players[seat]?.name ?? null)));
    announceUno(names.includes(null) && names.length === 1 ? null : names.filter(Boolean).join(' and ') || null);
  }, [s.eventId, s.events, s.players, mySeat]);

  /* ---------- hide event effects and errors after a moment ---------- */
  useEffect(() => {
    const id = s.eventId;
    const ms = s.events.some((e) => e.type === 'blank') ? BLANK_RULE_MS : BUBBLE_MS;
    const t = setTimeout(() => setFadedEventId(id), ms);
    return () => clearTimeout(t);
  }, [s.eventId, s.events]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 2200);
    return () => clearTimeout(t);
  }, [error]);

  /* ---------- Android back button closes the emote wheel, else asks before leaving ---------- */
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (emoteTray) setEmoteTray(false);
      else setLeaving(true);
      return true;
    });
    return () => sub.remove();
  }, [emoteTray]);

  /* ---------- what the last action should show on the table ---------- */
  const bubbles: Record<number, string> = {};
  let skipped: number | null = null;
  let message: string | null = null;
  if (fadedEventId !== s.eventId) {
    for (const e of s.events) {
      // A wild card: tell everyone which color to match now.
      if (e.type === 'play' && e.card.color === 'wild' && !(e.card.value === 'shuffle' && s.awaitingColor)) {
        const who = e.seat === mySeat ? 'You' : (s.players[e.seat]?.name ?? 'Someone');
        message = `${who} changed the color to ${cap(e.color)}!`;
      }
      if (e.type === 'colorChosen') {
        const who = e.seat === mySeat ? 'You' : (s.players[e.seat]?.name ?? 'Someone');
        message = `${who} changed the color to ${cap(e.color)}!`;
      }
      // Someone just got down to one card.
      if (e.type === 'lastCall') {
        bubbles[e.seat] = 'UNO!';
        if (e.seat === mySeat) message = 'UNO! One card left.';
      }
      if (e.type === 'skip') skipped = e.seat;
      if (e.type === 'shuffleHands') message = 'Hands shuffled!';
      if (e.type === 'deckShuffled') {
        message = e.seat === mySeat ? 'You shuffled the deck.' : `${s.players[e.seat]?.name ?? 'The host'} shuffled the deck.`;
      }
      if (e.type === 'discardAll') {
        bubbles[e.seat] = 'ALL!';
        const who = e.seat === mySeat ? 'You' : s.players[e.seat]?.name;
        message = `${who} put down every ${e.color} card!`;
      }
      if (e.type === 'swapHands') {
        const a = e.seat === mySeat ? 'You' : s.players[e.seat]?.name;
        const b = e.target === mySeat ? 'you' : s.players[e.target]?.name;
        bubbles[e.seat] = '⇆';
        bubbles[e.target] = '⇆';
        message = `${a} swapped hands with ${b}!`;
      }
      if (e.type === 'blank') {
        bubbles[e.seat] = '?';
        message = `Blank Wild rule: ${e.rule || 'no rule set'}`;
      }
      if (e.type === 'roundStart') message = 'Cards dealt. First to empty their hand wins!';
      if (e.type === 'stack') bubbles[e.seat] = `+${e.total}`;
      if (e.type === 'draw' && e.reason === 'stack') {
        bubbles[e.seat] = `Took ${e.count}`;
        if (e.seat === mySeat) message = `You took ${e.count} cards.`;
      }
      if (e.type === 'pass' && e.seat === mySeat && s.turn === mySeat && live) {
        // 2 players: Skip, Reverse, +2 and +4 give the same player another turn.
        const other = s.players.find((p) => p.id !== userId);
        message = `${other?.name ?? 'The other player'} is skipped, so it's your turn again.`;
      }
      if (e.type === 'draw' && e.reason === 'timeout') {
        if (e.seat === mySeat) message = "Time's up! You drew a card.";
        else bubbles[e.seat] = 'Too slow!';
      }
    }
  }
  const toast = error?.text ?? message;

  function onTapCard(card: Card) {
    const ids = selected;
    if (ids.includes(card.id)) {
      setSelection({ turnId: s.turnId, ids: ids.filter((id) => id !== card.id) });
    } else if (firstSelected && !isPowerCard(firstSelected.value) && sameKind(card.value, firstSelected.value)) {
      setSelection({ turnId: s.turnId, ids: [...ids, card.id] });
    } else if (playable.has(card.id)) {
      setSelection({ turnId: s.turnId, ids: [card.id] });
    }
  }
  function clearSelection() {
    setSelection({ turnId: -1, ids: [] });
  }
  async function playSelected(color?: Color, target?: number) {
    const ids = selected;
    clearSelection();
    await act({ type: 'playMany', cardIds: ids, color, target });
  }
  function onPlaySelected() {
    // A Wild in the selection needs a color first (the same color is used for every Wild).
    const wild = handCards.find((c) => selected.includes(c.id) && c.color === 'wild');
    // Wild Shuffle Hands: shuffle first; the color is picked after seeing the new cards.
    if (wild && wild.value !== 'shuffle') setPicking(wild);
    else playSelected();
  }
  function onPickColor(color: Color) {
    // Swap Hands also needs a player, chosen next.
    if (picking?.value === 'swap') setSwapColor(color);
    else if (picking) playSelected(color);
    setPicking(null);
  }

  if (mySeat < 0 || !me) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.centerText}>You are no longer in this game.</Text>
        <PrimaryButton title="Home" onPress={onLeave} />
      </SafeAreaView>
    );
  }

  const seats: SeatPlayer[] = s.players.map((p, i) => ({
    seat: i,
    name: p.name,
    color: p.avatarColor,
    userId: p.id,
    photo: i === mySeat ? myPhoto : undefined,
    cardCount: p.cardCount,
    offline: p.isBot,
    bubble: bubbles[i],
    emote: emotes?.[p.id],
  }));
  const current = s.players[s.turn];
  let status: string;
  if (ready) status = isHost ? 'Tap Deal cards to give everyone their cards.' : 'Waiting for the host to deal the cards…';
  else if (dealing) status = 'Dealing cards…';
  else if (!live) status = 'Round over';
  else if (me.isBot) status = 'You missed 3 turns, so the computer is playing for you.';
  else if (s.awaitingColor && !dealing) {
    status = myTurn ? 'Hands shuffled! Pick a color for your new cards.' : `${current.name} is choosing a color…`;
  }
  else if (!myTurn && facingCards) status = `${current.name} must take ${pendingDraw} cards or stack ${stackHint}.`;
  else if (!myTurn) status = current.isBot ? `${current.name} is away. Playing for them…` : `${current.name} is playing…`;
  else if (selected.length > 0) {
    status =
      selectable.size > 0
        ? `${selected.length} selected. Tap Play, or add more ${cardLabel(firstSelected!)} cards.`
        : `${selected.length} selected. Tap Play to put ${selected.length === 1 ? 'it' : 'them'} down.`;
  }
  else if (facingCards) {
    status = choosingStack
      ? `Choose ${stackHint} to stack on the ${pendingDraw} cards, then tap Pass.`
      : `+${pendingDraw} for you! Take the cards or use a power card.`;
  }
  else if (s.phase === 'played' && s.turnValue && isPowerCard(s.turnValue)) {
    status = 'Power card played. Tap Pass to end your turn.';
  } else if (s.phase === 'played') {
    status =
      playable.size > 0
        ? `You can add another ${cardLabel(top)}, or tap Pass to end your turn.`
        : 'Card played. Tap Pass to end your turn.';
  } else if (s.phase === 'drawn') {
    // After taking +2/+4 cards the turn stays with you, just like after drawing one card.
    const took = s.events.find((e) => e.type === 'draw' && e.reason === 'stack' && e.seat === mySeat);
    const got = took && took.type === 'draw' ? `You took ${took.count} cards.` : 'You drew a card.';
    status = playable.size > 0 ? `${got} Play a matching card or tap Pass.` : `${got} No match, so tap Pass.`;
  }
  else if (playable.size === 0 && !busy) status = 'No match. Tap the deck to draw a card.';
  else status = `Your turn. Match ${cap(s.color)} or ${cardLabel(top)}.`;

  const winner = s.winner !== null ? s.players[s.winner] : null;
  // Final hands: winner first, then fewest cards left.
  const standings = [...s.players].sort((a, b) => a.cardCount - b.cardCount);
  const myCards = handCards.length;
  const upNext = live ? s.players[nextSeat(s.turn, s.dir, s.players.length)] : null;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => setLeaving(true)}
          accessibilityRole="button"
          accessibilityLabel="Leave game"
          hitSlop={10}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}>
          <Text style={styles.iconText}>×</Text>
        </Pressable>
        <View style={styles.titleWrap}>
          <Text style={styles.round}>{s.players.length} players</Text>
          {upNext ? <Text style={styles.next}>Next: {upNext.id === userId ? 'you' : upNext.name}</Text> : null}
        </View>
        {onEmote ? (
          <Pressable
            onPress={() => setEmoteTray((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel="Send an emote"
            accessibilityState={{ expanded: emoteTray }}
            hitSlop={6}
            style={({ pressed }) => [styles.iconBtn, (pressed || emoteTray) && styles.iconBtnPressed]}>
            <Text style={styles.emoteBtnText}>😊</Text>
          </Pressable>
        ) : null}
        <View style={[styles.scorePill, myCards === 1 && styles.unoPill]}>
          <Text style={[styles.scoreText, myCards === 1 && styles.unoPillText]}>
            {myCards === 1 ? 'UNO!' : myCards}
            {myCards === 1 ? null : <Text style={styles.scoreOf}> cards</Text>}
          </Text>
        </View>

      </View>

      <View style={styles.table}>
        <RoundTable
          players={seats}
          mySeat={mySeat}
          turn={live ? s.turn : -1}
          dir={s.dir}
          discard={s.top && !dealing ? { color: s.top.color, label: cardLabel(s.top), id: s.top.id } : null}
          dealing={dealing ? { key: s.eventId, perSeat: dealSpritesPerSeat(s.players.length, s.settings.startCards) } : null}
          onShufflePress={isHost && (ready || live) ? () => act({ type: 'shuffleDeck' }) : undefined}
          shuffleDisabled={busy || dealing || s.drawCount < 2}
          shuffleKey={s.events.some((e) => e.type === 'deckShuffled') ? s.eventId : -1}
          currentColor={s.color}
          drawCount={s.drawCount}
          drawEnabled={myTurn && s.phase === 'turn' && !facingCards && !busy}
          onDrawPress={() => act({ type: 'draw' })}
          skippedSeat={skipped}
          turnTotalMs={TURN_MS}
          turnEndsAt={live && !dealing ? game.turnEndsAt : null}
        />
        {toast ? (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.toast} pointerEvents="none">
            <Text style={styles.toastText}>{toast}</Text>
          </Animated.View>
        ) : null}
      </View>

      <View style={[styles.banner, myTurn && styles.bannerYou]}>
        <Text style={[styles.bannerText, myTurn && styles.bannerTextYou]}>{status}</Text>
      </View>

      <View style={styles.actions}>
        {ready && isHost ? (
          <PrimaryButton title={busy ? 'Dealing…' : 'Deal cards'} onPress={() => act({ type: 'deal' })} disabled={busy} style={styles.dealBtn} />
        ) : null}
        {selected.length > 0 ? (
          <>
            <PrimaryButton
              title={`Play ${selected.length} ${selected.length === 1 ? 'card' : 'cards'}`}
              onPress={onPlaySelected}
              disabled={busy}
              compact style={styles.actionBtn}
            />
            <PrimaryButton title="Clear" variant="ghost" onPress={clearSelection} disabled={busy} compact style={styles.actionBtn} />
          </>
        ) : null}
        {me.isBot ? (
          <PrimaryButton
            title="I'm back"
            onPress={() => act({ type: 'resume' })}
            disabled={busy}
            compact style={styles.actionBtn}
          />
        ) : null}
        {choosingStack ? (
          <PrimaryButton
            title={`Take ${pendingDraw} cards instead`}
            variant="ghost"
            onPress={() => act({ type: 'take' })}
            disabled={busy}
            compact style={styles.actionBtn}
          />
        ) : null}
        {myTurn && canPass ? (
          <PrimaryButton
            title="Pass"
            variant={playable.size > 0 ? 'ghost' : 'primary'}
            onPress={() => act({ type: 'pass' })}
            disabled={busy}
            compact style={styles.actionBtn}
          />
        ) : null}
      </View>

      <View style={styles.hand}>
        <Hand cards={dealing ? [] : cards} selectable={selectable} selected={selected} myTurn={myTurn} onTap={onTapCard} />
      </View>

      {onEmote && emoteTray ? (
        <EmoteWheel
          onClose={() => setEmoteTray(false)}
          onPick={(id) => {
            // The wheel stays open, so several emotes can be sent in a row.
            const sent = onEmote(id);
            if (sent && Platform.OS !== 'web') Haptics.selectionAsync();
            return sent;
          }}
        />
      ) : null}

      <ColorPicker visible={picking !== null} onPick={onPickColor} onCancel={() => setPicking(null)} />
      {/* After Wild Shuffle Hands: pick the color with the new cards in view. */}
      <ColorPicker
        visible={myTurn && !!s.awaitingColor && picking === null && !busy}
        message="Hands are shuffled. Pick a color for your new cards."
        onPick={(color) => act({ type: 'chooseColor', color })}
      />

      <GameModal
        visible={swapColor !== null}
        title="Swap hands with…"
        message="Choose the player whose hand you want. You get all their cards and they get yours."
        onRequestClose={() => setSwapColor(null)}>
        <View style={styles.swapList}>
          {s.players.map((p, i) =>
            i === mySeat ? null : (
              <Pressable
                key={p.id}
                onPress={() => {
                  const color = swapColor;
                  setSwapColor(null);
                  if (color) playSelected(color, i);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Swap hands with ${p.name}`}
                style={({ pressed }) => [styles.swapRow, pressed && styles.swapRowPressed]}>
                <View style={[styles.standDot, { backgroundColor: p.avatarColor }]} />
                <Text style={styles.standName} numberOfLines={1}>
                  {p.name}
                </Text>
                {p.cardCount === 1 ? <Text style={styles.swapUno}>UNO!</Text> : null}
              </Pressable>
            ),
          )}
        </View>
        <PrimaryButton title="Cancel" variant="ghost" onPress={() => setSwapColor(null)} />
      </GameModal>

      <GameModal
        visible={facingMe && !choosingStack && !leaving && picking === null && swapColor === null}
        title={`+${pendingDraw} for you!`}
        message={`${passer ?? 'The last player'} passed you ${pendingDraw} cards. Take them, or use a power card to pass them on.`}
        onRequestClose={() => {}}>
        {stackOptions > 0 ? (
          <PrimaryButton
            title={`Use power card (${stackOptions})`}
            onPress={() => setStackTurnId(s.turnId)}
            disabled={busy}
          />
        ) : (
          <Text style={styles.waitText}>You have no {stackHint} that can be used.</Text>
        )}
        <PrimaryButton
          title={busy ? 'Taking…' : `Take ${pendingDraw} cards`}
          variant={stackOptions > 0 ? 'ghost' : 'primary'}
          onPress={() => act({ type: 'take' })}
          disabled={busy}
        />
      </GameModal>

      <GameModal
        visible={leaving}
        title={isHost ? 'Close the room?' : 'Leave game?'}
        message={
          isHost
            ? 'You are the host. If you leave, the room closes and everyone goes back home.'
            : 'The game keeps going without you. The computer will play your cards.'
        }
        onRequestClose={() => setLeaving(false)}>
        <PrimaryButton title="Keep playing" onPress={() => setLeaving(false)} />
        <PrimaryButton
          title={isHost ? 'Close room' : 'Leave'}
          variant="ghost"
          onPress={() => {
            setLeaving(false);
            onLeave();
          }}
        />
      </GameModal>

      <GameModal
        visible={!live && winner !== null && !leaving}
        title={winner?.id === userId ? 'You win!' : `${winner?.name} wins!`}
        message={winner?.id === userId ? 'You played your last card first.' : `${winner?.name} played their last card first.`}>
        <View style={styles.standings}>
          {standings.map((p) => (
            <View key={p.id} style={[styles.standRow, p.id === userId && styles.standRowMe]}>
              <View style={[styles.standDot, { backgroundColor: p.avatarColor }]} />
              <Text style={styles.standName} numberOfLines={1}>
                {p.id === userId ? 'You' : p.name}
              </Text>
              <Text style={styles.standScore}>
                {p.id === winner?.id ? 'Winner' : `${p.cardCount} ${p.cardCount === 1 ? 'card' : 'cards'} left`}
              </Text>
            </View>
          ))}
        </View>
        {isHost ? (
          <PrimaryButton title="Play again" onPress={() => act({ type: 'restart' })} disabled={busy} />
        ) : (
          <Text style={styles.waitText}>Waiting for the host to start a new game…</Text>
        )}
        <PrimaryButton title="Leave" variant="ghost" onPress={isHost ? () => setLeaving(true) : onLeave} />
      </GameModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  centerText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 16,
    color: Colors.text,
    textAlign: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  emoteBtnText: {
    fontSize: 20,
    lineHeight: 24,
  },
  iconBtnPressed: {
    backgroundColor: Colors.surfaceStrong,
  },
  iconText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 24,
    lineHeight: 26,
    color: Colors.text,
  },
  titleWrap: {
    flex: 1,
  },
  round: {
    fontFamily: Fonts.display,
    fontSize: 22,
    color: Colors.text,
  },
  next: {
    fontFamily: Fonts.body,
    fontSize: 12,
    color: Colors.textMuted,
  },
  scorePill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  scoreText: {
    fontFamily: Fonts.display,
    fontSize: 18,
    color: Colors.card.yellow,
    fontVariant: ['tabular-nums'],
  },
  unoPill: {
    backgroundColor: Colors.card.red,
    borderColor: 'transparent',
  },
  unoPillText: {
    color: '#FFFFFF',
  },
  scoreOf: {
    fontFamily: Fonts.body,
    fontSize: 12,
    color: Colors.textMuted,
  },
  table: {
    flex: 1,
    minHeight: 280,
    marginHorizontal: Spacing.sm,
  },
  toast: {
    position: 'absolute',
    top: '38%',
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(10,8,24,0.88)',
    borderWidth: 1,
    borderColor: Colors.line,
    maxWidth: '90%',
  },
  toastText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    color: Colors.text,
    textAlign: 'center',
  },
  banner: {
    alignSelf: 'center',
    marginHorizontal: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 999,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  bannerYou: {
    backgroundColor: Colors.card.yellow,
    borderColor: 'transparent',
  },
  bannerText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    color: Colors.text,
    textAlign: 'center',
  },
  bannerTextYou: {
    color: '#2A1D00',
  },
  /** Buttons share the row equally so up to four fit on narrow phones. */
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.sm,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingHorizontal: Spacing.md,
    marginTop: Spacing.sm,
    minHeight: 8,
  },
  dealBtn: {
    flex: 1,
    maxWidth: 320,
  },
  actionBtn: {
    flex: 1,
    minWidth: 0,
    maxWidth: 180,
  },
  hand: {
    paddingBottom: Spacing.sm,
    marginTop: Spacing.xs,
  },
  swapList: {
    gap: 8,
  },
  swapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  swapRowPressed: {
    backgroundColor: Colors.surfaceStrong,
  },
  swapUno: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: Colors.card.red,
  },
  standings: {
    gap: 6,
  },
  standRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: Colors.surface,
  },
  standRowMe: {
    backgroundColor: 'rgba(243,182,44,0.16)',
  },
  standDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  standName: {
    flex: 1,
    fontFamily: Fonts.bodyBold,
    fontSize: 15,
    color: Colors.text,
  },
  standScore: {
    fontFamily: Fonts.display,
    fontSize: 16,
    color: Colors.text,
    fontVariant: ['tabular-nums'],
  },
  waitText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 14,
    color: Colors.textMuted,
    textAlign: 'center',
  },
});
