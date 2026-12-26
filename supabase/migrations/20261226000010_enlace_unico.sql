-- Un solo enlace para entrar a Aret y a un grupo.
-- Probado en apps/web/src/shared/infrastructure/supabase/rls.test.ts.

-- Con grupo, la invitación también suma a la persona a ese grupo.
alter table public.invites add column group_id uuid references public.groups (id) on delete cascade;
create index on public.invites (group_id) where group_id is not null;

-- Mi invitación vigente a un grupo, o una nueva. Así compartir varias veces no llena la lista.
create or replace function public.group_invite(p_group uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_code text;
begin
  if not public.is_group_member(p_group) then
    raise exception 'No estás en ese grupo' using errcode = 'P0001';
  end if;
  -- Con al menos un día y un lugar por delante.
  select code into v_code from public.invites
   where group_id = p_group and created_by = auth.uid() and uses < max_uses and expires_at > now() + interval '1 day'
   order by expires_at desc limit 1;
  if v_code is null then
    insert into public.invites (code, created_by, note, max_uses, expires_at, group_id)
    select upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 12)), auth.uid(), g.name, 20, now() + interval '14 days', g.id
      from public.groups g where g.id = p_group
    returning code into v_code;
  end if;
  return v_code;
end $$;

-- Quien ya tiene cuenta entra al grupo. Devuelve el grupo. Abrirlo de nuevo no gasta otro lugar.
create or replace function public.accept_invite(p_code text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v public.invites;
begin
  if auth.uid() is null then
    raise exception 'Necesitás iniciar sesión';
  end if;
  -- Bloquea la fila: dos pestañas a la vez no gastan dos lugares.
  select * into v from public.invites where code = upper(trim(p_code)) and group_id is not null for update;
  if public.is_group_member(v.group_id) then
    return v.group_id;
  end if;
  if v.code is null or v.uses >= v.max_uses or v.expires_at <= now() then
    raise exception 'Esta invitación venció o ya no sirve' using errcode = 'P0001';
  end if;
  update public.invites set uses = uses + 1 where code = v.code;
  insert into public.group_members (group_id, user_id) values (v.group_id, auth.uid());
  return v.group_id;
end $$;

revoke all on function public.group_invite(uuid) from public, anon;
revoke all on function public.accept_invite(text) from public, anon;
grant execute on function public.group_invite(uuid), public.accept_invite(text) to authenticated;

-- Cuenta nueva: entra al grupo al confirmar el correo, no al pedir el código. Así nadie suma
-- a un grupo un correo que no es suyo. El lugar ya lo descontó enforce_invite().
create or replace function public.join_invited_group()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.group_members (group_id, user_id)
  select i.group_id, new.id from public.invites i
   where i.code = upper(trim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')))
     and i.group_id is not null and i.expires_at > now()
  on conflict do nothing;
  return null;
end $$;

-- Después de create_profile: los triggers corren por orden alfabético.
create trigger join_invited_group_new
  after insert on auth.users
  for each row when (new.email_confirmed_at is not null) execute function public.join_invited_group();
create trigger join_invited_group_confirmed
  after update of email_confirmed_at on auth.users
  for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null) execute function public.join_invited_group();

-- ---------------------------------------------------------------------------
-- Las invitaciones a un grupo se cierran con las mismas reglas que su código
-- ---------------------------------------------------------------------------
create or replace function public.close_group_invites()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'groups' then
    -- El código cambió: a mano, o porque sacaron a alguien que podía tener el enlace.
    update public.invites set expires_at = now() where group_id = new.id and expires_at > now();
  else
    -- Quien se va deja de invitar.
    update public.invites set expires_at = now()
     where group_id = old.group_id and created_by = old.user_id and expires_at > now();
  end if;
  return null;
end $$;

create trigger close_group_invites
  after update of invite_code on public.groups
  for each row when (old.invite_code is distinct from new.invite_code) execute function public.close_group_invites();
create trigger close_member_invites
  after delete on public.group_members
  for each row execute function public.close_group_invites();
