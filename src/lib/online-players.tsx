import type { RealtimeChannel } from '@supabase/supabase-js';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';

import { GameModal } from '@/components/game/game-modal';
import { PrimaryButton } from '@/components/primary-button';
import { ensureSession } from '@/lib/online';
import { getProfile, type Profile } from '@/lib/profile';
import { supabase } from '@/lib/supabase';

/**
 * Who has the app open right now, and invites between them.
 *
 * Uses a Supabase Realtime channel (presence + broadcast): nothing is stored in the
 * database. Players only show while the app is open and in front; someone in a room is
 * "busy" and is not offered to others. An invite reaches a player only while their app is
 * open, and is ignored after INVITE_MS.
 */

export const INVITE_MS = 60_000;
const CHANNEL = 'online-players';

export type OnlinePlayer = { userId: string; name: string; color: string };

type Meta = { name: string; color: string; busy: boolean };
type InviteMessage = { to: string; fromName: string; code: string };
/** receivedAt uses this phone's clock: the sender's clock may be set differently. */
type Invite = { fromName: string; code: string; receivedAt: number };

type OnlinePlayersValue = {
  /** Other players online and not in a room, sorted by name. */
  available: OnlinePlayer[];
  /** Asks a player to join a room by its code. */
  sendInvite: (to: string, code: string) => void;
  /** True while you are in a room, so you are not offered to others and get no invites. */
  setBusy: (busy: boolean) => void;
  /** Reads the saved profile again (after it is created or changed). */
  refreshProfile: () => void;
};

const OnlinePlayersContext = createContext<OnlinePlayersValue>({
  available: [],
  sendInvite: () => {},
  setBusy: () => {},
  refreshProfile: () => {},
});

export function useOnlinePlayers(): OnlinePlayersValue {
  return useContext(OnlinePlayersContext);
}

const cleanName = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 16) : '');
const cleanColor = (v: unknown) => (typeof v === 'string' && /^#[0-9A-Fa-f]{6}$/.test(v) ? v : '#9B5DE5');

export function OnlinePlayersProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(getProfile);
  const [userId, setUserId] = useState<string | null>(null);
  const [channel, setChannel] = useState<RealtimeChannel | null>(null);
  /** Counts (re)joins of the channel: after a reconnect you are announced again. */
  const [joins, setJoins] = useState(0);
  const [available, setAvailable] = useState<OnlinePlayer[]>([]);
  const [busy, setBusyState] = useState(false);
  const [active, setActive] = useState(AppState.currentState !== 'background');
  const [invite, setInvite] = useState<Invite | null>(null);
  // Read inside the channel's callbacks, which are set up once.
  const busyRef = useRef(busy);
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  /* ---------- connect once there is a profile (a name to show) ---------- */
  const hasProfile = profile !== null;
  useEffect(() => {
    if (!hasProfile) return;
    let alive = true;
    let ch: RealtimeChannel | null = null;
    (async () => {
      const uid = await ensureSession();
      if (!alive) return;
      await supabase.realtime.setAuth();
      if (!alive) return;
      ch = supabase.channel(CHANNEL, { config: { presence: { key: uid }, broadcast: { self: false } } });
      ch.on('presence', { event: 'sync' }, () => {
        const state = ch!.presenceState<Meta>();
        const list: OnlinePlayer[] = [];
        for (const [key, metas] of Object.entries(state)) {
          const meta = metas[metas.length - 1];
          if (key === uid || !meta || meta.busy) continue;
          const name = cleanName(meta.name);
          if (name) list.push({ userId: key, name, color: cleanColor(meta.color) });
        }
        list.sort((x, y) => x.name.localeCompare(y.name));
        setAvailable(list);
      })
        .on('broadcast', { event: 'invite' }, ({ payload }) => {
          // Broadcasts are live only (never replayed later), so an invite is always fresh.
          const p = payload as Partial<InviteMessage>;
          if (p.to !== uid || busyRef.current) return;
          if (typeof p.code !== 'string' || !/^[A-Z0-9]{4}$/.test(p.code)) return;
          setInvite({ fromName: cleanName(p.fromName) || 'A friend', code: p.code, receivedAt: Date.now() });
          if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        })
        .subscribe((status) => {
          if (alive && status === 'SUBSCRIBED') {
            setChannel(ch);
            setJoins((n) => n + 1);
          }
        });
      setUserId(uid);
    })().catch(() => {
      // Offline or sign-in failed: the game still works by sharing the room code.
    });
    return () => {
      alive = false;
      setChannel(null);
      setAvailable([]);
      if (ch) supabase.removeChannel(ch);
    };
    // Reconnect only when a profile first appears, not on every name change.
  }, [hasProfile]);

  /* ---------- show yourself (name, color, busy) only while the app is in front ---------- */
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!channel || !profile) return;
    if (active) channel.track({ name: profile.name, color: profile.avatarColor, busy } satisfies Meta).catch(() => {});
    else channel.untrack().catch(() => {});
  }, [channel, profile, busy, active, joins]);

  /* ---------- an invite you did not answer goes away ---------- */
  useEffect(() => {
    if (!invite) return;
    const t = setTimeout(() => setInvite(null), Math.max(0, invite.receivedAt + INVITE_MS - Date.now()));
    return () => clearTimeout(t);
  }, [invite]);

  // Joining a room (by invite or not) makes you busy: drop any open invite.
  const setBusy = useCallback((next: boolean) => {
    setBusyState(next);
    if (next) setInvite(null);
  }, []);

  // Stable, and keeps the same object when nothing changed, so callers can run it on focus.
  const refreshProfile = useCallback(() => {
    setProfile((prev) => {
      const next = getProfile();
      return prev && next && prev.name === next.name && prev.avatarColor === next.avatarColor ? prev : next;
    });
  }, []);

  const value: OnlinePlayersValue = {
    available,
    sendInvite: (to, code) => {
      if (!channel || !userId || !profile) return;
      const payload: InviteMessage = { to, fromName: profile.name, code };
      channel.send({ type: 'broadcast', event: 'invite', payload }).catch(() => {});
    },
    setBusy,
    refreshProfile,
  };

  return (
    <OnlinePlayersContext.Provider value={value}>
      {children}
      <GameModal
        visible={invite !== null}
        title={`${invite?.fromName ?? 'A friend'} invited you!`}
        message={`Join their room ${invite?.code ?? ''} and play together.`}
        onRequestClose={() => setInvite(null)}>
        <PrimaryButton
          title="Join"
          onPress={() => {
            const code = invite?.code;
            setInvite(null);
            if (code) router.push(`/room/${code}`);
          }}
        />
        <PrimaryButton title="Not now" variant="ghost" onPress={() => setInvite(null)} />
      </GameModal>
    </OnlinePlayersContext.Provider>
  );
}
