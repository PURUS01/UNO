-- Online rooms and server-authoritative games.
--
-- Clients only READ (rooms they are in, the public game view, their own hand).
-- Every write goes through the `game` Edge Function, which uses the service role and
-- calls the *_tx functions below. Full game state (all hands + draw pile) lives in
-- public.games, which no client role can read.

create schema if not exists private;

/* ---------------------------------------------------------------- tables */

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{4}$'),
  host_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'finished')),
  max_players int not null check (max_players between 2 and 10),
  settings jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.room_players (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 16),
  avatar_color text not null check (avatar_color ~ '^#[0-9A-Fa-f]{6}$'),
  seat int not null check (seat between 0 and 9),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id),
  unique (room_id, seat)
);
create index room_players_user_id_idx on public.room_players (user_id);

-- Secret: full engine state. RLS on, no policies, no grants to client roles.
create table public.games (
  room_id uuid primary key references public.rooms (id) on delete cascade,
  state jsonb not null,
  meta jsonb not null default '{}'::jsonb,
  version int not null default 1,
  turn_deadline timestamptz,
  updated_at timestamptz not null default now()
);

-- What every player in the room may see (card counts, top card, whose turn...).
create table public.game_public (
  room_id uuid primary key references public.rooms (id) on delete cascade,
  state jsonb not null,
  version int not null,
  turn_deadline timestamptz,
  updated_at timestamptz not null default now()
);

-- One row per player: only that player can read it.
create table public.hands (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  cards jsonb not null default '[]'::jsonb,
  drawn_card_id int,
  version int not null default 0,
  primary key (room_id, user_id)
);
create index hands_user_id_idx on public.hands (user_id);

/* ---------------------------------------------------------------- access */

-- Membership check used by RLS. SECURITY DEFINER avoids RLS recursion on room_players;
-- it lives in the unexposed `private` schema and only answers for the calling user.
create function private.is_room_member(p_room uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.room_players
    where room_id = p_room and user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_room_member(uuid) from public;
grant usage on schema private to authenticated;
grant execute on function private.is_room_member(uuid) to authenticated;

alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.games enable row level security;
alter table public.game_public enable row level security;
alter table public.hands enable row level security;

-- Clients: read-only, and only what they are allowed to see.
revoke all on public.rooms, public.room_players, public.games, public.game_public, public.hands from anon, authenticated;
grant select on public.rooms, public.room_players, public.game_public, public.hands to authenticated;
-- New tables are not exposed to the Data API automatically; the Edge Function needs these.
grant select, insert, update, delete
  on public.rooms, public.room_players, public.games, public.game_public, public.hands
  to service_role;

create policy "Members can see their rooms" on public.rooms
  for select to authenticated
  using ((select private.is_room_member(id)));

create policy "Members can see players in their rooms" on public.room_players
  for select to authenticated
  using ((select private.is_room_member(room_id)));

create policy "Members can see the public game view" on public.game_public
  for select to authenticated
  using ((select private.is_room_member(room_id)));

create policy "Players can see only their own hand" on public.hands
  for select to authenticated
  using ((select auth.uid()) = user_id);

/* ------------------------------------------- server-only write functions */
-- SECURITY INVOKER and executable only by service_role (the Edge Function).

create function public.create_room_tx(
  p_user uuid, p_name text, p_color text, p_max int, p_settings jsonb
)
returns public.rooms
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  v_room public.rooms;
begin
  for attempt in 1..20 loop
    v_code := '';
    for i in 1..4 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    begin
      insert into public.rooms (code, host_id, max_players, settings)
      values (v_code, p_user, p_max, p_settings)
      returning * into v_room;
      exit;
    exception when unique_violation then
      v_room := null;
    end;
  end loop;
  if v_room.id is null then
    raise exception 'Could not create a room code. Try again.';
  end if;

  insert into public.room_players (room_id, user_id, name, avatar_color, seat)
  values (v_room.id, p_user, p_name, p_color, 0);
  return v_room;
end;
$$;

create function public.join_room_tx(p_code text, p_user uuid, p_name text, p_color text)
returns public.rooms
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_room public.rooms;
  v_count int;
  v_seat int;
begin
  select * into v_room from public.rooms where code = upper(p_code) for update;
  if v_room.id is null then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  -- Already in the room: just update name/color (works during a game too).
  if exists (select 1 from public.room_players where room_id = v_room.id and user_id = p_user) then
    update public.room_players set name = p_name, avatar_color = p_color
    where room_id = v_room.id and user_id = p_user;
    return v_room;
  end if;

  if v_room.status <> 'lobby' then
    raise exception 'GAME_STARTED';
  end if;

  select count(*) into v_count from public.room_players where room_id = v_room.id;
  if v_count >= v_room.max_players then
    raise exception 'ROOM_FULL';
  end if;

  select min(s) into v_seat
  from generate_series(0, 9) s
  where s not in (select seat from public.room_players where room_id = v_room.id);

  insert into public.room_players (room_id, user_id, name, avatar_color, seat)
  values (v_room.id, p_user, p_name, p_color, v_seat);
  update public.rooms set updated_at = now() where id = v_room.id;
  return v_room;
end;
$$;

-- Leaving the lobby. Hands the host role to the next seat, deletes empty rooms.
create function public.leave_lobby_tx(p_room uuid, p_user uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_room public.rooms;
  v_next uuid;
begin
  select * into v_room from public.rooms where id = p_room for update;
  if v_room.id is null then
    return;
  end if;
  delete from public.room_players where room_id = p_room and user_id = p_user;

  select user_id into v_next from public.room_players
  where room_id = p_room order by seat limit 1;

  if v_next is null then
    delete from public.rooms where id = p_room;
  elsif v_room.host_id = p_user then
    update public.rooms set host_id = v_next, updated_at = now() where id = p_room;
  end if;
end;
$$;

-- Saves a new game state with an optimistic version check, plus the public view and
-- every player's hand, in one transaction. p_expected = null creates the game.
create function public.save_game_tx(
  p_room uuid,
  p_expected int,
  p_state jsonb,
  p_meta jsonb,
  p_public jsonb,
  p_hands jsonb,
  p_deadline timestamptz
)
returns int
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_version int;
begin
  if p_expected is null then
    insert into public.games (room_id, state, meta, version, turn_deadline)
    values (p_room, p_state, p_meta, 1, p_deadline)
    on conflict (room_id) do update
      set state = excluded.state, meta = excluded.meta, version = public.games.version + 1,
          turn_deadline = excluded.turn_deadline, updated_at = now()
    returning version into v_version;
  else
    update public.games
    set state = p_state, meta = p_meta, version = version + 1, turn_deadline = p_deadline, updated_at = now()
    where room_id = p_room and version = p_expected
    returning version into v_version;
    if v_version is null then
      raise exception 'VERSION_CONFLICT';
    end if;
  end if;

  insert into public.game_public (room_id, state, version, turn_deadline, updated_at)
  values (p_room, p_public, v_version, p_deadline, now())
  on conflict (room_id) do update
    set state = excluded.state, version = excluded.version,
        turn_deadline = excluded.turn_deadline, updated_at = now();

  insert into public.hands (room_id, user_id, cards, drawn_card_id, version)
  select p_room, (h ->> 'user_id')::uuid, h -> 'cards', (h ->> 'drawn_card_id')::int, v_version
  from jsonb_array_elements(p_hands) as h
  on conflict (room_id, user_id) do update
    set cards = excluded.cards, drawn_card_id = excluded.drawn_card_id, version = excluded.version;

  return v_version;
end;
$$;

revoke all on function public.create_room_tx(uuid, text, text, int, jsonb) from public, anon, authenticated;
revoke all on function public.join_room_tx(text, uuid, text, text) from public, anon, authenticated;
revoke all on function public.leave_lobby_tx(uuid, uuid) from public, anon, authenticated;
revoke all on function public.save_game_tx(uuid, int, jsonb, jsonb, jsonb, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.create_room_tx(uuid, text, text, int, jsonb) to service_role;
grant execute on function public.join_room_tx(text, uuid, text, text) to service_role;
grant execute on function public.leave_lobby_tx(uuid, uuid) to service_role;
grant execute on function public.save_game_tx(uuid, int, jsonb, jsonb, jsonb, jsonb, timestamptz) to service_role;

/* -------------------------------------------------------------- realtime */
-- Clients subscribe to changes; RLS above decides which rows each player receives.
alter publication supabase_realtime add table public.rooms, public.room_players, public.game_public, public.hands;
