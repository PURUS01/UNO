import { FunctionsHttpError } from '@supabase/supabase-js';

import type { Card, CardValue, Color, GameEvent, Phase, Settings } from '@/game/types';
import type { Direction } from '@/game/seating';
import { getProfile } from '@/lib/profile';
import { supabase } from '@/lib/supabase';

/* ---------------------------------------------------------------- shapes */

export type Room = {
  id: string;
  code: string;
  host_id: string;
  status: 'lobby' | 'playing' | 'finished';
  max_players: number;
  settings: Settings;
};

export type RoomPlayer = {
  user_id: string;
  name: string;
  avatar_color: string;
  seat: number;
};

/** What the server shares with everyone in the room. Hands are never included. */
export type PublicGame = {
  settings: Settings;
  players: {
    id: string;
    name: string;
    avatarColor: string;
    isBot: boolean;
    cardCount: number;
    score: number;
    calledLast: boolean;
  }[];
  /** Face-up card; null before the cards are dealt. */
  top: Card | null;
  color: Color;
  drawCount: number;
  turn: number;
  dir: Direction;
  phase: Phase;
  /** First card value played this turn; extra cards must be the same kind. */
  turnValue: CardValue | null;
  /** +2/+4 cards waiting for the player whose turn it is (take or stack). */
  pendingDraw: number;
  /** Smallest draw card (2 or 4) that may be stacked on them. */
  pendingMin: number;
  /** After Wild Shuffle Hands: the player whose turn it is picks the color now. */
  awaitingColor?: boolean;
  round: number;
  turnId: number;
  eventId: number;
  events: GameEvent[];
  winner: number | null;
};

export type GameRow = {
  state: PublicGame;
  version: number;
  turn_deadline: string | null;
  updated_at: string;
};

export type HandRow = {
  cards: Card[];
  drawn_card_id: number | null;
  version: number;
};

export type GameAction =
  | { type: 'play'; cardId: number; color?: Color; target?: number }
  | { type: 'playMany'; cardIds: number[]; color?: Color; target?: number }
  | { type: 'draw' }
  | { type: 'take' }
  | { type: 'deal' }
  | { type: 'shuffleDeck' }
  | { type: 'pass' }
  | { type: 'chooseColor'; color: Color }
  | { type: 'callLast' }
  | { type: 'nextRound' }
  | { type: 'restart' }
  | { type: 'resume' }
  | { type: 'timeout' };

/* ---------------------------------------------------------------- session */

let signingIn: Promise<string> | null = null;

/** Signs in as a guest the first time; afterwards reuses the saved session. Returns the user id. */
export function ensureSession(): Promise<string> {
  if (!signingIn) {
    signingIn = (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) return data.session.user.id;
      const { data: signed, error } = await supabase.auth.signInAnonymously();
      if (error || !signed.user) throw new Error('Could not connect. Check your internet and try again.');
      return signed.user.id;
    })().catch((e) => {
      signingIn = null;
      throw e;
    });
  }
  return signingIn;
}

/* ---------------------------------------------------------------- server calls */

async function call<T>(body: Record<string, unknown>): Promise<T> {
  await ensureSession();
  const { data, error } = await supabase.functions.invoke('game', { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const payload = await error.context.json().catch(() => null);
      throw new Error(payload?.error ?? 'Something went wrong. Try again.');
    }
    throw new Error('Could not reach the server. Check your internet and try again.');
  }
  if (data?.error) throw new Error(data.error);
  return data as T;
}

function me() {
  const profile = getProfile();
  if (!profile) throw new Error('Set your name first.');
  return { name: profile.name, color: profile.avatarColor };
}

export function createRoom(maxPlayers: number, settings: Settings) {
  return call<{ roomId: string; code: string }>({ action: 'create', maxPlayers, settings, ...me() });
}

export function joinRoom(code: string) {
  return call<{ roomId: string; code: string }>({ action: 'join', code, ...me() });
}

export function startGame(roomId: string) {
  return call<{ ok: true }>({ action: 'start', roomId });
}

export function leaveRoom(roomId: string) {
  return call<{ ok: true }>({ action: 'leave', roomId });
}

export function sendAction(roomId: string, action: GameAction) {
  return call<{ ok: true }>({ action: 'act', roomId, ...action });
}
