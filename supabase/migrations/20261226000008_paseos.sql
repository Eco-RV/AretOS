-- Paseos: estimado por persona, ahorro individual, itinerario entre todos y recuerdo.
-- Aret no guarda ni mueve plata: son números que cada quien anota.
-- Probado en apps/web/src/shared/infrastructure/supabase/rls.test.ts.

create table public.trips (
  id           uuid primary key default gen_random_uuid(),
  group_id     uuid not null references public.groups (id) on delete cascade,
  owner        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  destination  text not null check (char_length(btrim(destination)) between 1 and 120),
  description  text not null default '' check (char_length(description) <= 1000),
  starts_on    date,
  ends_on      date,
  -- Hasta cuándo ahorrar. Sin valor, hasta que empieza el paseo.
  save_by      date,
  -- Entre cuántos se divide lo compartido.
  people       int not null default 2 check (people between 1 and 50),
  -- Colones por dólar, anotado a mano.
  usd_rate     numeric(10, 2) check (usd_rate > 0),
  created_at   timestamptz not null default now(),
  constraint trip_dates_in_order check (ends_on is null or (starts_on is not null and ends_on >= starts_on)),
  constraint save_before_trip check (save_by is null or starts_on is null or save_by <= starts_on)
);
create index on public.trips (group_id);

create table public.trip_members (
  trip_id  uuid not null references public.trips (id) on delete cascade,
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  status   text not null check (status in ('going', 'no')),
  primary key (trip_id, user_id)
);

create table public.trip_costs (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips (id) on delete cascade,
  author      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category    text not null check (category in ('flights', 'lodging', 'food', 'transport', 'extras')),
  label       text not null check (char_length(btrim(label)) between 1 and 120),
  amount      numeric(12, 2) not null check (amount > 0),
  currency    text not null check (currency in ('CRC', 'USD')),
  -- person: cada quien paga ese monto | shared: se divide entre todos
  split       text not null check (split in ('person', 'shared')),
  link        text not null default '' check (link = '' or (link ~ '^https?://' and char_length(link) <= 500)),
  priced_on   date not null default current_date,
  created_at  timestamptz not null default now()
);
create index on public.trip_costs (trip_id);

-- En colones. Solo lo ve su dueño: ni el grupo ni quien creó el paseo.
create table public.trip_savings (
  trip_id  uuid not null references public.trips (id) on delete cascade,
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  saved    numeric(12, 2) not null check (saved >= 0),
  primary key (trip_id, user_id)
);

-- Último avance del grupo mostrado. Sin permisos para el cliente: sale por trip_group_progress().
create table public.trip_progress (
  trip_id      uuid primary key references public.trips (id) on delete cascade,
  percent      int not null,
  computed_on  date not null
);

create table public.trip_ideas (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips (id) on delete cascade,
  author      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null check (char_length(btrim(title)) between 1 and 120),
  link        text not null default '' check (link = '' or (link ~ '^https?://' and char_length(link) <= 500)),
  status      text not null default 'proposed' check (status in ('proposed', 'planned', 'discarded')),
  day         date,
  position    int not null default 0,
  reason      text not null default '' check (char_length(reason) <= 200),
  created_at  timestamptz not null default now(),
  constraint planned_has_day check ((status = 'planned') = (day is not null)),
  constraint discarded_has_reason check ((status = 'discarded') = (btrim(reason) <> ''))
);
create index on public.trip_ideas (trip_id);

create table public.trip_idea_votes (
  idea_id  uuid not null references public.trip_ideas (id) on delete cascade,
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  primary key (idea_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Quién ve y quién administra
-- ---------------------------------------------------------------------------
create or replace function public.can_see_trip(p_trip uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.trips t where t.id = p_trip and public.is_group_member(t.group_id));
$$;

-- Quien creó el paseo o el dueño del grupo, mientras siga en el grupo.
create or replace function public.can_manage_trip(p_trip uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.trips t join public.groups g on g.id = t.group_id
     where t.id = p_trip and public.is_group_member(t.group_id) and auth.uid() in (t.owner, g.owner)
  );
$$;

revoke all on function public.can_see_trip(uuid) from public, anon;
revoke all on function public.can_manage_trip(uuid) from public, anon;
grant execute on function public.can_see_trip(uuid), public.can_manage_trip(uuid) to authenticated;

alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.trip_costs enable row level security;
alter table public.trip_savings enable row level security;
alter table public.trip_progress enable row level security;
alter table public.trip_ideas enable row level security;
alter table public.trip_idea_votes enable row level security;

create policy "veo los paseos de mis grupos" on public.trips
  for select to authenticated using (public.is_group_member(group_id));
create policy "propongo paseos en mis grupos" on public.trips
  for insert to authenticated with check (owner = auth.uid() and public.is_group_member(group_id));
create policy "edita quien administra" on public.trips
  for update to authenticated using (public.can_manage_trip(id)) with check (public.is_group_member(group_id));
create policy "borra quien administra" on public.trips
  for delete to authenticated using (public.can_manage_trip(id));

create policy "veo quién va" on public.trip_members
  for select to authenticated using (public.can_see_trip(trip_id));
create policy "respondo por mí" on public.trip_members
  for insert to authenticated with check (user_id = auth.uid() and public.can_see_trip(trip_id));
create policy "cambio mi respuesta" on public.trip_members
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.can_see_trip(trip_id));

create policy "veo los gastos" on public.trip_costs
  for select to authenticated using (public.can_see_trip(trip_id));
create policy "agrego gastos" on public.trip_costs
  for insert to authenticated with check (author = auth.uid() and public.can_see_trip(trip_id));
create policy "edita quien lo anotó o administra" on public.trip_costs
  for update to authenticated
  using (public.can_see_trip(trip_id) and (author = auth.uid() or public.can_manage_trip(trip_id)))
  with check (public.can_see_trip(trip_id));
create policy "borra quien lo anotó o administra" on public.trip_costs
  for delete to authenticated using (public.can_see_trip(trip_id) and (author = auth.uid() or public.can_manage_trip(trip_id)));

create policy "veo solo mi ahorro" on public.trip_savings
  for select to authenticated using (user_id = auth.uid());
create policy "anoto mi ahorro" on public.trip_savings
  for insert to authenticated with check (user_id = auth.uid() and public.can_see_trip(trip_id));
create policy "cambio mi ahorro" on public.trip_savings
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.can_see_trip(trip_id));

create policy "veo las ideas" on public.trip_ideas
  for select to authenticated using (public.can_see_trip(trip_id));
create policy "propongo ideas" on public.trip_ideas
  for insert to authenticated with check (author = auth.uid() and public.can_see_trip(trip_id));
create policy "borra quien la propuso o administra" on public.trip_ideas
  for delete to authenticated using (public.can_see_trip(trip_id) and (author = auth.uid() or public.can_manage_trip(trip_id)));

-- Las subconsultas pasan por la RLS de trip_ideas.
create policy "veo los votos" on public.trip_idea_votes
  for select to authenticated using (exists (select 1 from public.trip_ideas i where i.id = idea_id));
create policy "voto por mí" on public.trip_idea_votes
  for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from public.trip_ideas i where i.id = idea_id));
create policy "quito mi voto" on public.trip_idea_votes
  for delete to authenticated using (user_id = auth.uid());

revoke all on
  public.trips, public.trip_members, public.trip_costs, public.trip_savings,
  public.trip_progress, public.trip_ideas, public.trip_idea_votes
from public, anon, authenticated;

-- Por columnas: un paseo no cambia de grupo ni de dueño, y un gasto no cambia de paseo ni de autor.
grant select, delete on public.trips to authenticated;
grant insert (group_id, destination, description, starts_on, ends_on, save_by, people, usd_rate),
      update (destination, description, starts_on, ends_on, save_by, people, usd_rate) on public.trips to authenticated;
grant select, delete on public.trip_costs to authenticated;
grant insert (trip_id, category, label, amount, currency, split, link, priced_on),
      update (category, label, amount, currency, split, link, priced_on) on public.trip_costs to authenticated;
grant select, insert, update on public.trip_members, public.trip_savings to authenticated;
-- El estado, el día y el orden de una idea cambian por place_idea() y order_ideas().
grant select, delete on public.trip_ideas to authenticated;
grant insert (trip_id, title, link) on public.trip_ideas to authenticated;
grant select, insert, delete on public.trip_idea_votes to authenticated;
grant all on
  public.trips, public.trip_members, public.trip_costs, public.trip_savings,
  public.trip_progress, public.trip_ideas, public.trip_idea_votes
to service_role;

-- Quien propone el paseo va.
create or replace function public.add_trip_owner()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.trip_members (trip_id, user_id, status) values (new.id, new.owner, 'going');
  return null;
end $$;

create trigger add_trip_owner
  after insert on public.trips
  for each row execute function public.add_trip_owner();

-- ---------------------------------------------------------------------------
-- Itinerario: cualquiera del grupo acomoda o descarta ideas
-- ---------------------------------------------------------------------------
create or replace function public.place_idea(p_idea uuid, p_status text, p_day date default null, p_reason text default '')
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_trip public.trips;
begin
  select t.* into v_trip from public.trips t join public.trip_ideas i on i.trip_id = t.id where i.id = p_idea;
  if v_trip.id is null or not public.can_see_trip(v_trip.id) then
    raise exception 'No podés ver esa idea' using errcode = 'P0001';
  end if;
  if p_status = 'planned' and (p_day < v_trip.starts_on or p_day > coalesce(v_trip.ends_on, v_trip.starts_on)) then
    raise exception 'Ese día queda fuera del paseo' using errcode = 'P0001';
  end if;
  update public.trip_ideas
     set status = p_status,
         day = case when p_status = 'planned' then p_day end,
         reason = case when p_status = 'discarded' then btrim(p_reason) else '' end,
         position = case when p_status = 'planned' then
           (select coalesce(max(o.position), 0) + 1 from public.trip_ideas o where o.trip_id = v_trip.id and o.day = p_day and o.id <> p_idea)
         else 0 end
   where id = p_idea;
end $$;

create or replace function public.order_ideas(p_trip uuid, p_ids uuid[])
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_see_trip(p_trip) then
    raise exception 'No podés ver ese paseo' using errcode = 'P0001';
  end if;
  update public.trip_ideas i set position = o.n
    from unnest(p_ids) with ordinality as o (id, n)
   where i.id = o.id and i.trip_id = p_trip and i.status = 'planned';
end $$;

revoke all on function public.place_idea(uuid, text, date, text) from public, anon;
revoke all on function public.order_ideas(uuid, uuid[]) from public, anon;
grant execute on function public.place_idea(uuid, text, date, text), public.order_ideas(uuid, uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Avance del grupo
-- ---------------------------------------------------------------------------
-- Cuánto necesita cada quien, en colones. Misma cuenta que estimate() en modules/trips/domain/estimate.ts.
-- Null sin gastos, o si hay gastos en dólares y falta el tipo de cambio.
create or replace function public.trip_quota(p_trip uuid)
returns numeric
language sql stable security definer set search_path = '' as $$
  select case when bool_or(c.currency = 'USD') and max(t.usd_rate) is null then null else
    sum(c.amount * case when c.currency = 'USD' then t.usd_rate else 1 end / case when c.split = 'shared' then t.people else 1 end)
  end
  from public.trip_costs c join public.trips t on t.id = c.trip_id
  where c.trip_id = p_trip;
$$;
revoke all on function public.trip_quota(uuid) from public, anon, authenticated;

-- Porcentaje de 10 en 10, sin montos ni cuántos ahorran. Null si ahorran menos de 3: con 2, el total
-- deja despejar lo del otro. Se calcula una vez al día: en vivo, bastaría mover el monto propio o un
-- gasto hasta cambiar de escalón para despejar la suma de los demás.
create or replace function public.trip_group_progress(p_trip uuid)
returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_today   date := (now() at time zone 'America/Costa_Rica')::date;
  v_quota   numeric;
  v_going   int;
  v_savers  int;
  v_saved   numeric;
  v_percent int;
begin
  if not public.can_see_trip(p_trip) then
    return null;
  end if;
  v_quota := public.trip_quota(p_trip);
  select count(*), count(*) filter (where s.saved > 0), sum(least(coalesce(s.saved, 0), v_quota))
    into v_going, v_savers, v_saved
    from public.trip_members m
    left join public.trip_savings s on s.trip_id = m.trip_id and s.user_id = m.user_id
   where m.trip_id = p_trip and m.status = 'going';
  if v_savers < 3 or v_quota is null then
    return null;
  end if;
  insert into public.trip_progress as p (trip_id, percent, computed_on)
  values (p_trip, floor(v_saved / (v_quota * v_going) * 10)::int * 10, v_today)
  on conflict (trip_id) do update set percent = excluded.percent, computed_on = excluded.computed_on
    where p.computed_on < excluded.computed_on;
  select percent into v_percent from public.trip_progress where trip_id = p_trip;
  return v_percent;
end $$;
revoke all on function public.trip_group_progress(uuid) from public, anon;
grant execute on function public.trip_group_progress(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Recuerdo: publicaciones de un paseo. Las ve el grupo del paseo y no salen en el feed general.
-- Fotos, comentarios y reacciones siguen la RLS de activity.
-- ---------------------------------------------------------------------------
alter table public.activity add column trip_id uuid references public.trips (id) on delete cascade;
create index on public.activity (trip_id) where trip_id is not null;
alter table public.activity drop constraint activity_visibility_check;
alter table public.activity add constraint activity_visibility_check check (
  (trip_id is null and visibility in ('circle', 'members'))
  or (trip_id is not null and visibility = 'trip' and kind = 'post')
);

alter policy "veo actividad según visibilidad" on public.activity
  using (case when trip_id is null then public.can_see(actor, visibility) else public.can_see_trip(trip_id) end);
alter policy "publico como yo" on public.activity
  with check (
    actor = auth.uid() and kind in ('post', 'day_complete', 'streak')
    and (trip_id is null or public.can_see_trip(trip_id))
  );

-- ---------------------------------------------------------------------------
-- Al salir del grupo, tampoco cuenta en los paseos que no pasaron
-- ---------------------------------------------------------------------------
create or replace function public.leave_group_trips()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.trip_members m
   using public.trips t
   where t.id = m.trip_id and t.group_id = old.group_id and m.user_id = old.user_id
     and coalesce(t.ends_on, t.starts_on, current_date) >= current_date;
  delete from public.trip_idea_votes v
   using public.trip_ideas i, public.trips t
   where i.id = v.idea_id and t.id = i.trip_id and t.group_id = old.group_id and v.user_id = old.user_id
     and coalesce(t.ends_on, t.starts_on, current_date) >= current_date;
  return null;
end $$;

create trigger leave_group_trips
  after delete on public.group_members
  for each row execute function public.leave_group_trips();
