-- Permisos explícitos y cierres de privacidad. Probado en
-- apps/web/src/shared/infrastructure/supabase/rls.test.ts.

-- ---------------------------------------------------------------------------
-- Permisos por tabla
-- Los proyectos nuevos de Supabase ya no exponen solas las tablas de public:
-- sin GRANT, la app recibe "permission denied" aunque la RLS lo permita.
-- Se parte de cero para que el resultado no dependa de cómo se creó el proyecto.
-- ---------------------------------------------------------------------------
revoke all on
  public.profiles, public.invites, public.groups, public.group_members,
  public.habits, public.checkins, public.events, public.event_rsvps,
  public.goals, public.goal_steps, public.favorite_games, public.linked_accounts,
  public.activity, public.reactions
from public, anon, authenticated;

grant select, update on public.profiles to authenticated;
grant select, delete on public.invites, public.group_members to authenticated;
grant select, insert, delete on public.activity, public.reactions to authenticated;
grant select, insert, update, delete on
  public.groups, public.habits, public.checkins, public.events, public.event_rsvps,
  public.goals, public.goal_steps, public.favorite_games, public.linked_accounts
to authenticated;

grant all on
  public.profiles, public.invites, public.groups, public.group_members,
  public.habits, public.checkins, public.events, public.event_rsvps,
  public.goals, public.goal_steps, public.favorite_games, public.linked_accounts,
  public.activity, public.reactions
to service_role;

-- ---------------------------------------------------------------------------
-- Editar una fila propia no puede apuntarla a algo ajeno
-- ---------------------------------------------------------------------------
-- Un check-in movido al hábito de otra persona le ocupaba el día (unique habit_id, local_date).
alter policy "edito mis check-ins" on public.checkins
  with check (
    owner = auth.uid()
    and exists (select 1 from public.habits h where h.id = habit_id and h.owner = auth.uid())
  );

alter policy "cambio mi respuesta" on public.event_rsvps
  with check (
    user_id = auth.uid() and exists (select 1 from public.events e where e.id = event_id)
  );

-- Los hitos de metas y eventos los escriben los triggers, no el cliente.
alter policy "publico como yo" on public.activity
  with check (actor = auth.uid() and kind in ('post', 'day_complete', 'streak'));

-- ---------------------------------------------------------------------------
-- El feed copia el título de eventos y metas: esa copia sigue al original.
-- Si pasa a privado (o a un solo grupo) o se borra, sale del feed.
-- ---------------------------------------------------------------------------
create or replace function public.sync_event_activity()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' or new.visibility not in ('circle', 'members') then
    delete from public.activity
     where actor = old.owner and kind = 'event_new' and payload ->> 'event_id' = old.id::text;
  else
    update public.activity
       set body = new.title,
           visibility = new.visibility,
           payload = jsonb_build_object('event_id', new.id, 'starts_at', new.starts_at)
     where actor = new.owner and kind = 'event_new' and payload ->> 'event_id' = new.id::text;
  end if;
  return null;
end $$;

create trigger sync_event_activity
  after update of title, starts_at, visibility or delete on public.events
  for each row execute function public.sync_event_activity();

create or replace function public.sync_goal_activity()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' or new.visibility = 'private' then
    delete from public.activity
     where actor = old.owner and kind = 'goal_done' and payload ->> 'goal_id' = old.id::text;
  else
    update public.activity
       set body = new.title, visibility = new.visibility
     where actor = new.owner and kind = 'goal_done' and payload ->> 'goal_id' = new.id::text;
  end if;
  return null;
end $$;

create trigger sync_goal_activity
  after update of title, visibility or delete on public.goals
  for each row execute function public.sync_goal_activity();
