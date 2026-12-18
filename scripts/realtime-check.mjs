// Manual check that live updates reach other players (and hands stay private).
// Usage: node scripts/realtime-check.mjs   (reads .env)
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';

const env = Object.fromEntries(
  readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('='))
    .map((l) => l.split('=').map((s) => s.trim())),
);
const make = () =>
  createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  });
const ok = (cond, msg) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`);
  if (!cond) process.exitCode = 1;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const host = make();
const guest = make();
const { data: h } = await host.auth.signInAnonymously();
const { data: g } = await guest.auth.signInAnonymously();
const game = (client, body) => client.functions.invoke('game', { body }).then((r) => r.data);

const created = await game(host, { action: 'create', name: 'Host', color: '#E4433B', maxPlayers: 3, settings: {} });
const roomId = created.roomId;

const seen = { players: 0, room: 0, game: 0, ownHand: 0, otherHand: 0 };
await guest.realtime.setAuth();
const joined = await game(guest, { action: 'join', code: created.code, name: 'Guest', color: '#2F7EE3' });
ok(joined.roomId === roomId, `guest joined ${created.code}`);

const channel = guest
  .channel(`room-${roomId}`)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'room_players', filter: `room_id=eq.${roomId}` }, () => seen.players++)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` }, () => seen.room++)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'game_public', filter: `room_id=eq.${roomId}` }, () => seen.game++)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'hands' }, (p) => {
    if (p.new.user_id === g.user.id) seen.ownHand++;
    else seen.otherHand++;
  });
await new Promise((resolve) => channel.subscribe((s) => s === 'SUBSCRIBED' && resolve()));
await wait(1500);

const third = make();
await third.auth.signInAnonymously();
await game(third, { action: 'join', code: created.code, name: 'Third', color: '#2FA56C' });
await wait(2500);
ok(seen.players > 0, `guest saw a new player join live (${seen.players} events)`);

await game(host, { action: 'start', roomId });
await wait(3000);
ok(seen.room > 0, `guest saw the room switch to playing (${seen.room} events)`);
ok(seen.game > 0, `guest received the public game view (${seen.game} events)`);
ok(seen.ownHand > 0, `guest received own hand (${seen.ownHand} events)`);
ok(seen.otherHand === 0, `guest never received anyone else's hand (${seen.otherHand} events)`);

for (const c of [guest, third, host]) await game(c, { action: 'leave', roomId });
await guest.removeChannel(channel);
process.exit();
