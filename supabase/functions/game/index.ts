// The `game` Edge Function: the only place that changes rooms and games.
// Clients call it with supabase.functions.invoke('game', { body: { action, ... } }).
import { createClient } from 'npm:@supabase/supabase-js@2';

import { runBotStep } from '../_shared/game/bot.ts';
import { dealAnimationMs, MAX_START_CARDS, MIN_START_CARDS } from '../_shared/game/deck.ts';
import {
  callLastCard,
  chooseColor,
  createTable,
  dealCards,
  drawCard,
  isLive,
  nextRound,
  pass,
  playCard,
  playCards,
  shuffleDeck,
  takeCards,
  timeout,
  topCard,
} from '../_shared/game/engine.ts';
import { COLORS, EXTRA_CARDS, type Color, type ExtraCard, type GameEvent, type GameState, type Result, type Settings } from '../_shared/game/types.ts';

const TURN_MS = 30_000;
/** How long a computer-played seat waits before moving, so everyone sees the turn go round. */
const BOT_TURN_MS = 2_500;
/** Missed turns in a row before the computer plays for that player. */
const AFK_LIMIT = 3;
const MAX_BOT_STEPS = 12;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function secretKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    if (keys.default) return keys.default;
  } catch {
    // fall through to the legacy key
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** A problem the player should see, e.g. "That room is full." */
class UserError extends Error {}

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/* ---------------------------------------------------------------- input checks */

function cleanName(v: unknown): string {
  const name = typeof v === 'string' ? v.trim() : '';
  if (name.length < 1 || name.length > 16) throw new UserError('Use a name of 1 to 16 letters.');
  return name;
}

function cleanColor(v: unknown): string {
  if (typeof v !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(v)) throw new UserError('Pick an avatar color.');
  return v;
}

function cleanSettings(v: any): Settings {
  const n = Number(v?.startCards);
  if (!Number.isInteger(n) || n < MIN_START_CARDS || n > MAX_START_CARDS) {
    throw new UserError(`Cards per player must be ${MIN_START_CARDS} to ${MAX_START_CARDS}.`);
  }
  const startCards = n;
  const targetScore = [200, 300, 500].includes(v?.targetScore) ? v.targetScore : 500;
  const extras = Object.fromEntries(EXTRA_CARDS.map((id) => [id, v?.extras?.[id] === true])) as Record<ExtraCard, boolean>;
  const rule = typeof v?.blankRule === 'string' ? v.blankRule.trim().slice(0, 60) : '';
  const blankRule = extras.blank ? rule || 'Everyone draws 1 card' : '';
  return { startCards, targetScore, shuffleHands: v?.shuffleHands === true, extras, blankRule };
}

/* ---------------------------------------------------------------- game storage */

type Meta = { missed?: Record<string, number>; left?: Record<string, boolean> };
type GameRow = { room_id: string; state: GameState; meta: Meta; version: number; turn_deadline: string | null };

function publicView(s: GameState) {
  return {
    settings: s.settings,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatarColor: p.avatarColor,
      isBot: p.isBot,
      cardCount: p.hand.length,
      score: p.score,
      calledLast: p.calledLast,
    })),
    // Before the deal there is no card face up yet.
    top: s.discard.length > 0 ? topCard(s) : null,
    color: s.color,
    drawCount: s.drawPile.length,
    turn: s.turn,
    dir: s.dir,
    phase: s.phase,
    turnValue: s.turnValue ?? null,
    pendingDraw: s.pendingDraw ?? 0,
    pendingMin: s.pendingMin ?? 0,
    awaitingColor: s.awaitingColor ?? false,
    round: s.round,
    turnId: s.turnId,
    eventId: s.eventId,
    events: s.events,
    winner: s.winner,
  };
}

function handsOf(s: GameState) {
  return s.players.map((p, seat) => ({
    user_id: p.id,
    cards: p.hand,
    drawn_card_id: s.phase === 'drawn' && s.turn === seat ? s.drawnCardId : null,
  }));
}

/**
 * Plays ONE turn for a seat the computer covers (player left or is away): play or draw,
 * then pass. Called only when that seat's short timer runs out, so it is never instant.
 */
function botTurn(s: GameState): GameState {
  const seat = s.turn;
  const turnId = s.turnId;
  const events: GameEvent[] = [];
  let steps = 0;
  while (isLive(s) && s.turn === seat && s.turnId === turnId && steps++ < MAX_BOT_STEPS) {
    s = runBotStep(s, seat);
    events.push(...s.events);
  }
  return { ...s, events };
}

/** extraMs: added to a new turn's time, e.g. so the first turn starts after the dealing animation. */
async function save(
  roomId: string,
  expected: number | null,
  s: GameState,
  meta: Meta,
  prev: GameRow | null,
  extraMs = 0,
) {
  let deadline: string | null = null;
  if (isLive(s)) {
    // Keep the running timer within a turn, unless a computer-covered player just came back.
    const sameTurn =
      prev && prev.state.turnId === s.turnId && prev.turn_deadline && !prev.state.players[s.turn]?.isBot;
    if (s.players[s.turn].isBot) deadline = new Date(Date.now() + BOT_TURN_MS + extraMs).toISOString();
    else deadline = sameTurn ? prev.turn_deadline : new Date(Date.now() + TURN_MS + extraMs).toISOString();
  }
  const { data, error } = await admin.rpc('save_game_tx', {
    p_room: roomId,
    p_expected: expected,
    p_state: s,
    p_meta: meta,
    p_public: publicView(s),
    p_hands: handsOf(s),
    p_deadline: deadline,
  });
  if (error) {
    if (error.message.includes('VERSION_CONFLICT')) throw new Conflict();
    throw error;
  }
  return data as number;
}

class Conflict extends Error {}

async function loadRoom(roomId: unknown) {
  if (typeof roomId !== 'string') throw new UserError('Room not found.');
  const { data, error } = await admin.from('rooms').select('*').eq('id', roomId).maybeSingle();
  if (error) throw error;
  if (!data) throw new UserError('This room was closed.');
  return data as { id: string; code: string; host_id: string; status: string; settings: Settings };
}

async function loadGame(roomId: string): Promise<GameRow> {
  const { data, error } = await admin.from('games').select('*').eq('room_id', roomId).maybeSingle();
  if (error) throw error;
  if (!data) throw new UserError('The game has not started yet.');
  return data as GameRow;
}

/* ---------------------------------------------------------------- actions */

async function createRoom(uid: string, body: any) {
  const max = Number(body.maxPlayers);
  if (!Number.isInteger(max) || max < 2 || max > 10) throw new UserError('Choose 2 to 10 players.');
  // Tidy up rooms their host closed over an hour ago (best effort).
  await admin
    .from('rooms')
    .delete()
    .eq('status', 'finished')
    .lt('updated_at', new Date(Date.now() - 60 * 60 * 1000).toISOString());
  const { data, error } = await admin.rpc('create_room_tx', {
    p_user: uid,
    p_name: cleanName(body.name),
    p_color: cleanColor(body.color),
    p_max: max,
    p_settings: cleanSettings(body.settings),
  });
  if (error) throw error;
  return { roomId: data.id, code: data.code };
}

async function joinRoom(uid: string, body: any) {
  const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
  if (!/^[A-Z0-9]{4}$/.test(code)) throw new UserError('Room codes have 4 letters or numbers.');
  const { data, error } = await admin.rpc('join_room_tx', {
    p_code: code,
    p_user: uid,
    p_name: cleanName(body.name),
    p_color: cleanColor(body.color),
  });
  if (error) {
    if (error.message.includes('ROOM_NOT_FOUND')) throw new UserError('No room with that code. Check the code and try again.');
    if (error.message.includes('GAME_STARTED')) {
      const { data: r } = await admin.from('rooms').select('status').eq('code', code).maybeSingle();
      throw new UserError(r?.status === 'finished' ? 'That room has been closed.' : 'That game has already started.');
    }
    if (error.message.includes('ROOM_FULL')) throw new UserError('That room is full.');
    throw error;
  }
  return { roomId: data.id, code: data.code };
}

async function startGame(uid: string, body: any) {
  const room = await loadRoom(body.roomId);
  if (room.host_id !== uid) throw new UserError('Only the host can start the game.');
  if (room.status === 'finished') throw new UserError('This room was closed.');
  if (room.status === 'playing') return { ok: true };
  const { data: players, error } = await admin
    .from('room_players')
    .select('user_id, name, avatar_color, seat')
    .eq('room_id', room.id)
    .order('seat');
  if (error) throw error;
  if (!players || players.length < 2) throw new UserError('You need at least 2 players to start.');

  // The table is set but nothing is dealt: the host taps Deal cards next.
  const state = createTable(
    players.map((p) => ({ id: p.user_id, name: p.name, avatarColor: p.avatar_color, isBot: false })),
    room.settings,
  );
  await save(room.id, null, state, {}, null);
  const { error: upErr } = await admin
    .from('rooms')
    .update({ status: 'playing', updated_at: new Date().toISOString() })
    .eq('id', room.id);
  if (upErr) throw upErr;
  return { ok: true };
}

async function leaveRoom(uid: string, body: any) {
  const room = await loadRoom(body.roomId).catch(() => null);
  if (!room) return { ok: true };

  // The host leaving closes the room: everyone still in it sees it close and goes home.
  // Players stay listed until they leave too, so they keep receiving the room's updates.
  if (room.host_id === uid || room.status === 'finished') {
    if (room.status !== 'finished') {
      const { error } = await admin
        .from('rooms')
        .update({ status: 'finished', updated_at: new Date().toISOString() })
        .eq('id', room.id);
      if (error) throw error;
    }
    await admin.from('room_players').delete().eq('room_id', room.id).eq('user_id', uid);
    const { count } = await admin
      .from('room_players')
      .select('user_id', { count: 'exact', head: true })
      .eq('room_id', room.id);
    if (!count) await admin.from('rooms').delete().eq('id', room.id);
    return { ok: true };
  }

  if (room.status === 'lobby') {
    const { error } = await admin.rpc('leave_lobby_tx', { p_room: room.id, p_user: uid });
    if (error) throw error;
    return { ok: true };
  }

  // Leaving during a game: the server plays that seat from now on.
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const row = await loadGame(room.id);
      const s: GameState = structuredClone(row.state);
      const seat = s.players.findIndex((p) => p.id === uid);
      if (seat >= 0) s.players[seat].isBot = true;
      const meta: Meta = { ...row.meta, left: { ...row.meta.left, [uid]: true } };
      const humans = s.players.filter((p) => !meta.left?.[p.id]);

      await admin.from('room_players').delete().eq('room_id', room.id).eq('user_id', uid);
      if (humans.length === 0) {
        await admin.from('rooms').delete().eq('id', room.id);
        return { ok: true };
      }
      if (room.host_id === uid) {
        await admin.from('rooms').update({ host_id: humans[0].id }).eq('id', room.id);
      }
      await save(room.id, row.version, s, meta, row);
      return { ok: true };
    } catch (e) {
      if (!(e instanceof Conflict)) throw e;
    }
  }
  throw new UserError('The table is busy. Try again.');
}

async function act(uid: string, body: any) {
  const room = await loadRoom(body.roomId);
  if (room.status === 'finished') throw new UserError('The host closed this room.');
  const type = body.type as string;

  for (let attempt = 0; attempt < 3; attempt++) {
    const row = await loadGame(room.id);
    let s = row.state;
    const meta: Meta = { missed: { ...row.meta.missed }, left: { ...row.meta.left } };
    const seat = s.players.findIndex((p) => p.id === uid);
    if (seat < 0 || meta.left?.[uid]) throw new UserError('You are not in this game.');

    // Any real action means the player is here: stop auto-playing for them.
    if (type !== 'timeout') {
      meta.missed![uid] = 0;
      if (s.players[seat].isBot) {
        s = structuredClone(s);
        s.players[seat].isBot = false;
      }
    }

    let result: Result;
    let extraMs = 0;
    switch (type) {
      case 'play': {
        const color = COLORS.includes(body.color) ? (body.color as Color) : undefined;
        const target = body.target === undefined ? undefined : Number(body.target);
        result = playCard(s, seat, Number(body.cardId), color, Math.random, { target });
        break;
      }
      case 'playMany': {
        const color = COLORS.includes(body.color) ? (body.color as Color) : undefined;
        const ids = Array.isArray(body.cardIds) ? body.cardIds.slice(0, 30).map(Number) : [];
        const target = body.target === undefined ? undefined : Number(body.target);
        result = playCards(s, seat, ids, color, Math.random, target);
        break;
      }
      case 'draw':
        result = drawCard(s, seat);
        break;
      case 'pass':
        result = pass(s, seat);
        break;
      case 'take':
        result = takeCards(s, seat);
        break;
      case 'chooseColor': {
        if (!COLORS.includes(body.color)) throw new UserError('Choose a color.');
        result = chooseColor(s, seat, body.color as Color);
        break;
      }
      case 'callLast':
        result = callLastCard(s, seat);
        break;
      case 'nextRound':
        if (s.phase !== 'roundOver') return { ok: true };
        result = nextRound(s);
        break;
      case 'restart': {
        if (room.host_id !== uid) throw new UserError('Only the host can start a new game.');
        if (s.phase !== 'gameOver' && s.phase !== 'roundOver') return { ok: true };
        const players = s.players.map((p) => ({ id: p.id, name: p.name, avatarColor: p.avatarColor, isBot: !!meta.left?.[p.id] }));
        // Back to a set table; the host deals again.
        result = { ok: true, state: createTable(players, s.settings) };
        break;
      }
      case 'shuffleDeck':
        if (room.host_id !== uid) throw new UserError('Only the host can shuffle the deck.');
        result = shuffleDeck(s, seat);
        break;
      case 'deal': {
        if (room.host_id !== uid) throw new UserError('Only the host can deal the cards.');
        if (s.phase !== 'ready') return { ok: true };
        result = dealCards(s);
        if (result.ok) extraMs = dealAnimationMs(s.players.length, s.settings.startCards);
        break;
      }
      case 'resume':
        result = { ok: true, state: s };
        break;
      case 'timeout': {
        // Anyone in the room may report an expired turn; the server checks the clock.
        if (!isLive(s) || !row.turn_deadline) return { ok: true };
        if (Date.now() < new Date(row.turn_deadline).getTime() - 500) return { ok: true };
        const late = s.players[s.turn];
        if (late.isBot) {
          // A computer-covered seat: make its move now that its short wait is over.
          result = { ok: true, state: botTurn(s) };
          break;
        }
        result = timeout(s, s.turn);
        // Only a turn with no move at all counts as missed (not forgetting to tap Pass).
        if (s.phase === 'turn') {
          const missed = (meta.missed![late.id] ?? 0) + 1;
          meta.missed![late.id] = missed;
          if (result.ok && missed >= AFK_LIMIT) result.state.players[s.turn].isBot = true;
        } else {
          meta.missed![late.id] = 0;
        }
        break;
      }
      default:
        throw new UserError('Unknown action.');
    }

    if (!result.ok) throw new UserError(result.error);
    try {
      const version = await save(room.id, row.version, result.state, meta, row, extraMs);
      return { ok: true, version };
    } catch (e) {
      if (!(e instanceof Conflict)) throw e;
      // Someone else moved at the same moment; retry against the new state.
    }
  }
  throw new UserError('The table is busy. Try again.');
}

/* ---------------------------------------------------------------- entry */

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
    const { data: auth, error: authErr } = await admin.auth.getUser(token);
    if (authErr || !auth.user) return reply(401, { error: 'Please restart the app and try again.' });
    const uid = auth.user.id;

    const body = await req.json().catch(() => ({}));
    switch (body.action) {
      case 'create':
        return reply(200, await createRoom(uid, body));
      case 'join':
        return reply(200, await joinRoom(uid, body));
      case 'start':
        return reply(200, await startGame(uid, body));
      case 'leave':
        return reply(200, await leaveRoom(uid, body));
      case 'act':
        return reply(200, await act(uid, body));
      default:
        return reply(200, { error: 'Unknown action.' });
    }
  } catch (e) {
    if (e instanceof UserError) return reply(200, { error: e.message });
    console.error(e);
    return reply(500, { error: 'Something went wrong on the server. Try again.' });
  }
});
