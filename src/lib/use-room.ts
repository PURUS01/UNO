import type { RealtimeChannel } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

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

function toLiveGame(row: GameRow): LiveGame {
  // Use the server's own clock difference (deadline - saved time) so a phone with the
  // wrong time still shows the right countdown.
  const left = row.turn_deadline ? Date.parse(row.turn_deadline) - Date.parse(row.updated_at) : null;
  return { row, turnEndsAt: left === null ? null : Date.now() + left };
}

/** Loads a room and keeps it up to date with Supabase Realtime. */
export function useRoom(roomId: string | null): RoomView {
  const [view, setView] = useState<RoomView>({ userId: null, room: undefined, players: [], game: null, hand: null });

  useEffect(() => {
    if (!roomId) return;
    let alive = true;
    let channel: RealtimeChannel | null = null;
    let uid = '';

    const applyGame = (row: GameRow) =>
      setView((v) => (v.game && v.game.row.version > row.version ? v : { ...v, game: toLiveGame(row) }));
    const applyHand = (row: HandRow) =>
      setView((v) => (v.hand && v.hand.version > row.version ? v : { ...v, hand: row }));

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
        game: game.data && (!v.game || game.data.version >= v.game.row.version) ? toLiveGame(game.data) : v.game,
        hand: hand.data && (!v.hand || hand.data.version >= v.hand.version) ? hand.data : v.hand,
      }));
    };

    (async () => {
      uid = await ensureSession();
      if (!alive) return;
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
        .subscribe((status) => {
          // Reload after (re)connecting so nothing missed while offline is lost.
          if (status === 'SUBSCRIBED') loadAll();
        });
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
      if (channel) supabase.removeChannel(channel);
    };
  }, [roomId]);

  return view;
}
