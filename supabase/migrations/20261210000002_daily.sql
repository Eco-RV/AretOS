-- El día: hábitos (rutinas, medicamentos, cuidados, entrenos) y check-ins.
-- Las rachas se calculan en el dominio (TypeScript) a partir de estos datos.

create table public.habits (
  id           uuid primary key default gen_random_uuid(),
  owner        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 80),
  kind         text not null default 'routine' check (kind in ('routine', 'medication', 'care', 'workout')),
  icon         text not null default '' check (char_length(icon) <= 16),
  -- Días de la semana en que toca (0 = domingo … 6 = sábado).
  days         smallint[] not null default '{0,1,2,3,4,5,6}'
               check (days <@ '{0,1,2,3,4,5,6}'::smallint[] and cardinality(days) between 1 and 7),
  time_of_day  time,
  dose         text not null default '' check (char_length(dose) <= 60),
  notes        text not null default '' check (char_length(notes) <= 280),
  visibility   text not null default 'private' check (visibility in ('private', 'circle', 'members')),
  position     int not null default 0,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  -- Lo de salud nunca se comparte, lo diga quien lo diga.
  constraint medication_is_private check (kind <> 'medication' or visibility = 'private')
);

create index on public.habits (owner, active);

create table public.checkins (
  id          uuid primary key default gen_random_uuid(),
  habit_id    uuid not null references public.habits (id) on delete cascade,
  owner       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Fecha local del usuario (no derivada de UTC: un check a las 6:30 a. m. en CR es de ese día).
  local_date  date not null,
  done_at     timestamptz not null default now(),
  note        text not null default '' check (char_length(note) <= 280),
  unique (habit_id, local_date)
);

create index on public.checkins (owner, local_date);

alter table public.habits enable row level security;
alter table public.checkins enable row level security;

create policy "veo hábitos según visibilidad" on public.habits
  for select to authenticated using (public.can_see(owner, visibility));
create policy "creo mis hábitos" on public.habits
  for insert to authenticated with check (owner = auth.uid());
create policy "edito mis hábitos" on public.habits
  for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "borro mis hábitos" on public.habits
  for delete to authenticated using (owner = auth.uid());

create policy "veo check-ins de hábitos visibles" on public.checkins
  for select to authenticated using (
    exists (select 1 from public.habits h where h.id = habit_id and public.can_see(h.owner, h.visibility))
  );
create policy "marco mis hábitos" on public.checkins
  for insert to authenticated with check (
    owner = auth.uid()
    and exists (select 1 from public.habits h where h.id = habit_id and h.owner = auth.uid())
  );
create policy "edito mis check-ins" on public.checkins
  for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "desmarco mis check-ins" on public.checkins
  for delete to authenticated using (owner = auth.uid());
