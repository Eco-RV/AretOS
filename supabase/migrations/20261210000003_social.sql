-- Social: calendario compartido, metas, juegos favoritos, cuentas vinculadas y feed.

-- ---------------------------------------------------------------------------
-- Calendario
-- ---------------------------------------------------------------------------
create table public.events (
  id           uuid primary key default gen_random_uuid(),
  owner        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 100),
  description  text not null default '' check (char_length(description) <= 1000),
  location     text not null default '' check (char_length(location) <= 120),
  starts_at    timestamptz not null,
  ends_at      timestamptz,
  all_day      boolean not null default false,
  -- private | group (solo ese grupo) | circle (quien comparte grupo conmigo) | members (toda la red)
  visibility   text not null default 'circle' check (visibility in ('private', 'group', 'circle', 'members')),
  group_id     uuid references public.groups (id) on delete cascade,
  created_at   timestamptz not null default now(),
  constraint group_needs_id check (visibility <> 'group' or group_id is not null),
  constraint ends_after_start check (ends_at is null or ends_at >= starts_at)
);

create index on public.events (starts_at);

create table public.event_rsvps (
  event_id    uuid not null references public.events (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  status      text not null check (status in ('going', 'maybe', 'no')),
  updated_at  timestamptz not null default now(),
  primary key (event_id, user_id)
);

alter table public.events enable row level security;
alter table public.event_rsvps enable row level security;

create policy "veo eventos según visibilidad" on public.events
  for select to authenticated using (
    owner = auth.uid()
    or (visibility = 'group' and public.is_group_member(group_id))
    or (visibility in ('circle', 'members') and public.can_see(owner, visibility))
  );
create policy "creo mis eventos" on public.events
  for insert to authenticated with check (
    owner = auth.uid() and (group_id is null or public.is_group_member(group_id))
  );
create policy "edito mis eventos" on public.events
  for update to authenticated using (owner = auth.uid())
  with check (owner = auth.uid() and (group_id is null or public.is_group_member(group_id)));
create policy "borro mis eventos" on public.events
  for delete to authenticated using (owner = auth.uid());

-- La subconsulta a events pasa por su propia RLS: solo respondo a lo que veo.
create policy "veo respuestas de eventos visibles" on public.event_rsvps
  for select to authenticated using (exists (select 1 from public.events e where e.id = event_id));
create policy "respondo a eventos visibles" on public.event_rsvps
  for insert to authenticated with check (
    user_id = auth.uid() and exists (select 1 from public.events e where e.id = event_id)
  );
create policy "cambio mi respuesta" on public.event_rsvps
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "quito mi respuesta" on public.event_rsvps
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Metas
-- ---------------------------------------------------------------------------
create table public.goals (
  id            uuid primary key default gen_random_uuid(),
  owner         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 100),
  description   text not null default '' check (char_length(description) <= 1000),
  category      text not null default 'personal'
                check (category in ('personal', 'health', 'career', 'learning', 'finance', 'social', 'fun')),
  horizon       text not null default 'year' check (horizon in ('week', 'month', 'quarter', 'year', 'life')),
  target_date   date,
  status        text not null default 'active' check (status in ('active', 'done', 'paused', 'dropped')),
  visibility    text not null default 'private' check (visibility in ('private', 'circle', 'members')),
  position      int not null default 0,
  created_at    timestamptz not null default now(),
  completed_at  timestamptz
);

create table public.goal_steps (
  id        uuid primary key default gen_random_uuid(),
  goal_id   uuid not null references public.goals (id) on delete cascade,
  title     text not null check (char_length(title) between 1 and 120),
  done      boolean not null default false,
  position  int not null default 0
);

create index on public.goals (owner, status);
create index on public.goal_steps (goal_id);

alter table public.goals enable row level security;
alter table public.goal_steps enable row level security;

create policy "veo metas según visibilidad" on public.goals
  for select to authenticated using (public.can_see(owner, visibility));
create policy "creo mis metas" on public.goals
  for insert to authenticated with check (owner = auth.uid());
create policy "edito mis metas" on public.goals
  for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "borro mis metas" on public.goals
  for delete to authenticated using (owner = auth.uid());

create policy "veo pasos de metas visibles" on public.goal_steps
  for select to authenticated using (exists (select 1 from public.goals g where g.id = goal_id));
create policy "manejo pasos de mis metas" on public.goal_steps
  for all to authenticated
  using (exists (select 1 from public.goals g where g.id = goal_id and g.owner = auth.uid()))
  with check (exists (select 1 from public.goals g where g.id = goal_id and g.owner = auth.uid()));

-- ---------------------------------------------------------------------------
-- Perfil: juegos favoritos y cuentas vinculadas (integraciones reales: diferido)
-- ---------------------------------------------------------------------------
create table public.favorite_games (
  id         uuid primary key default gen_random_uuid(),
  owner      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 80),
  platform   text not null default 'pc' check (platform in ('pc', 'steam', 'osu', 'minecraft', 'console', 'mobile', 'other')),
  cover_url  text,
  position   int not null default 0,
  created_at timestamptz not null default now()
);

create table public.linked_accounts (
  id           uuid primary key default gen_random_uuid(),
  owner        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  provider     text not null check (provider in ('steam', 'osu', 'minecraft', 'github', 'discord')),
  external_id  text not null check (char_length(external_id) between 1 and 80),
  -- Solo una integración del servidor marca verified; el usuario no puede.
  verified     boolean not null default false,
  data         jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  unique (owner, provider)
);

alter table public.favorite_games enable row level security;
alter table public.linked_accounts enable row level security;

create policy "juegos visibles para miembros" on public.favorite_games
  for select to authenticated using (true);
create policy "manejo mis juegos" on public.favorite_games
  for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

create policy "cuentas visibles para miembros" on public.linked_accounts
  for select to authenticated using (true);
create policy "vinculo mis cuentas" on public.linked_accounts
  for insert to authenticated with check (owner = auth.uid() and verified = false);
create policy "edito mis cuentas" on public.linked_accounts
  for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid() and verified = false);
create policy "desvinculo mis cuentas" on public.linked_accounts
  for delete to authenticated using (owner = auth.uid());

-- ---------------------------------------------------------------------------
-- Feed: actividad (posts + hitos) y reacciones
-- ---------------------------------------------------------------------------
create table public.activity (
  id          uuid primary key default gen_random_uuid(),
  actor       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('post', 'day_complete', 'streak', 'goal_done', 'event_new', 'joined')),
  body        text not null default '' check (char_length(body) <= 500),
  payload     jsonb not null default '{}'::jsonb,
  visibility  text not null default 'circle' check (visibility in ('circle', 'members')),
  created_at  timestamptz not null default now()
);

create index on public.activity (created_at desc);

create table public.reactions (
  activity_id  uuid not null references public.activity (id) on delete cascade,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  emoji        text not null check (emoji in ('🔥', '💪', '❤️', '👏', '😂')),
  created_at   timestamptz not null default now(),
  primary key (activity_id, user_id, emoji)
);

alter table public.activity enable row level security;
alter table public.reactions enable row level security;

create policy "veo actividad según visibilidad" on public.activity
  for select to authenticated using (public.can_see(actor, visibility));
create policy "publico como yo" on public.activity
  for insert to authenticated with check (actor = auth.uid());
create policy "borro lo mío" on public.activity
  for delete to authenticated using (actor = auth.uid());

create policy "veo reacciones de lo que veo" on public.reactions
  for select to authenticated using (exists (select 1 from public.activity a where a.id = activity_id));
create policy "reacciono a lo que veo" on public.reactions
  for insert to authenticated with check (
    user_id = auth.uid() and exists (select 1 from public.activity a where a.id = activity_id)
  );
create policy "quito mi reacción" on public.reactions
  for delete to authenticated using (user_id = auth.uid());

-- Hitos automáticos: meta cumplida y evento nuevo no privado.
create or replace function public.activity_from_goal()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'done' and old.status is distinct from 'done' and new.visibility <> 'private' then
    insert into public.activity (actor, kind, body, payload, visibility)
    values (new.owner, 'goal_done', new.title, jsonb_build_object('goal_id', new.id), new.visibility);
  end if;
  return new;
end $$;

create trigger activity_from_goal
  after update of status on public.goals
  for each row execute function public.activity_from_goal();

create or replace function public.activity_from_event()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Los eventos de un solo grupo no van al feed general (el feed no filtra por grupo).
  if new.visibility in ('circle', 'members') then
    insert into public.activity (actor, kind, body, payload, visibility)
    values (new.owner, 'event_new', new.title,
            jsonb_build_object('event_id', new.id, 'starts_at', new.starts_at), new.visibility);
  end if;
  return new;
end $$;

create trigger activity_from_event
  after insert on public.events
  for each row execute function public.activity_from_event();
