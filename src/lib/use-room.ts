import type { RealtimeChannel } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { EMOTE_COOLDOWN_MS, EMOTE_MS, isEmote, type Emote } from '@/constants/emotes';
import { ensureSession, type GameRow, type HandRow, type Room, type RoomPlayer } from '@/lib/online';
import { supabase } from '@/lib/supabase';

export type LiveGame = {
  row: GameRow;
  /** Local time when the current turn runs out (server deadline adjusted for clock differences). */
  turnEndsAt: number | null;
};

export type RoomView = {
  userId: string | null;
  /** undefined while loading, null when the room no longer exists or you are not in it. */
  room: Room | null | undefined;
  players: RoomPlayer[];
  game: LiveGame | null;
  hand: HandRow | null;
};

/** An emote showing over a player's seat. `key` is new for every emote, so repeats animate again. */
export type ShownEmote = { id: Emote; key: number };

export type RoomLive = RoomView & {
  /** Emotes showing right now, by player id. */
  emotes: Record<string, ShownEmote>;
  /** Sends an emote to everyone in the room. Returns false while on cooldown. */
  sendEmote: (id: Emote) => boolean;
};

let emoteKey = 0;

function toLiveGame(row: GameRow): LiveGame {
  // Use the server's own clock difference (deadline - saved time) so a phone with the
  // wrong time still shows the right countdown.
  const left = row.turn_deadline ? Date.parse(row.turn_deadline) - Date.parse(row.updated_at) : null;
  return { row, turnEndsAt: left === null ? null : Date.now() + left };
}

/** Loads a room and keeps it up to date with Supabase Realtime. */
export function useRoom(roomId: string | null): RoomLive {
  const [view, setView] = useState<RoomView>({ userId: null, room: undefined, players: [], game: null, hand: null });
  const [emotes, setEmotes] = useState<Record<string, ShownEmote>>({});
  const channelRef = useRef<RealtimeChannel | null>(null);
  const userIdRef = useRef('');
  const lastSentRef = useRef(0);
  /** When each player's last emote arrived, to ignore anyone flooding the table. */
  const lastSeenRef = useRef<Record<string, number>>({});
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  /** Shows an emote over a player's seat, then clears it (unless a newer one replaced it). */
  const showEmote = useCallback((from: string, id: Emote) => {
    const key = ++emoteKey;
    setEmotes((e) => ({ ...e, [from]: { id, key } }));
    const timer = setTimeout(() => {
      timersRef.current.delete(timer);
      setEmotes((e) => {
        if (e[from]?.key !== key) return e;
        const next = { ...e };
        delete next[from];
        return next;
      });
    }, EMOTE_MS);
    timersRef.current.add(timer);
  }, []);

  const sendEmote = useCallback(
    (id: Emote) => {
      const channel = channelRef.current;
      const from = userIdRef.current;
      const now = Date.now();
      if (!channel || !from || now - lastSentRef.current < EMOTE_COOLDOWN_MS) return false;
      lastSentRef.current = now;
      // Broadcasts are not echoed back, so show your own emote straight away.
      showEmote(from, id);
      channel.send({ type: 'broadcast', event: 'emote', payload: { from, emote: id } }).catch(() => {});
      return true;
    },
    [showEmote],
  );

  // Clear pending emote timers when leaving the screen.
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, []);

  useEffect(() => {
    if (!roomId) return;
    let alive = true;
    let channel: RealtimeChannel | null = null;
    let uid = '';

    // Skip copies we already have (same version): reloading after a reconnect or when the
    // app comes back would otherwise redraw the whole table for nothing.
    const applyGame = (row: GameRow) =>
      setView((v) => (v.game && v.game.row.version >= row.version ? v : { ...v, game: toLiveGame(row) }));
    const applyHand = (row: HandRow) =>
      setView((v) => (v.hand && v.hand.version >= row.version ? v : { ...v, hand: row }));

    const loadPlayers = async () => {
      const { data } = await supabase
        .from('room_players')
        .select('user_id, name, avatar_color, seat')
        .eq('room_id', roomId)
        .order('seat');
      if (alive && data) setView((v) => ({ ...v, players: data }));
    };

    const loadAll = async () => {
      const [room, players, game, hand] = await Promise.all([
        supabase.from('rooms').select('id, code, host_id, status, max_players, settings').eq('id', roomId).maybeSingle(),
        supabase.from('room_players').select('user_id, name, avatar_color, seat').eq('room_id', roomId).order('seat'),
        supabase.from('game_public').select('state, version, turn_deadline, updated_at').eq('room_id', roomId).maybeSingle(),
        supabase.from('hands').select('cards, drawn_card_id, version').eq('room_id', roomId).eq('user_id', uid).maybeSingle(),
      ]);
      if (!alive || room.error) return;
      setView((v) => ({
        ...v,
        room: room.data ?? null,
        players: players.data ?? v.players,
        game: game.data && (!v.game || game.data.version > v.game.row.version) ? toLiveGame(game.data) : v.game,
        hand: hand.data && (!v.hand || hand.data.version > v.hand.version) ? hand.data : v.hand,
      }));
    };

    (async () => {
      uid = await ensureSession();
      if (!alive) return;
      userIdRef.current = uid;
      setView((v) => ({ ...v, userId: uid }));
      await supabase.realtime.setAuth();
      channel = supabase
        .channel(`room-${roomId}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` }, (p) => {
          if (p.eventType === 'DELETE') setView((v) => ({ ...v, room: null }));
          else setView((v) => ({ ...v, room: p.new as Room }));
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'room_players', filter: `room_id=eq.${roomId}` }, () => {
          loadPlayers();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'game_public', filter: `room_id=eq.${roomId}` }, (p) => {
          if (p.eventType !== 'DELETE') applyGame(p.new as GameRow);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'hands', filter: `user_id=eq.${uid}` }, (p) => {
          const row = p.new as HandRow & { room_id?: string };
          if (p.eventType !== 'DELETE' && row.room_id === roomId) applyHand(row);
        })
        .on('broadcast', { event: 'emote' }, ({ payload }) => {
          const from = payload?.from;
          if (typeof from !== 'string' || !isEmote(payload?.emote) || from === uid) return;
          const now = Date.now();
          if (now - (lastSeenRef.current[from] ?? 0) < EMOTE_COOLDOWN_MS / 2) return;
          lastSeenRef.current[from] = now;
          showEmote(from, payload.emote);
        })
        .subscribe((status) => {
          // Reload after (re)connecting so nothing missed while offline is lost.
          if (status === 'SUBSCRIBED') loadAll();
        });
      channelRef.current = channel;
      loadAll();
    })().catch(() => {
      if (alive) setView((v) => ({ ...v, room: null }));
    });

    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active' && uid) loadAll();
    });

    return () => {
      alive = false;
      appState.remove();
      channelRef.current = null;
      if (channel) supabase.removeChannel(channel);
    };
  }, [roomId, showEmote]);

  return { ...view, emotes, sendEmote };
}
