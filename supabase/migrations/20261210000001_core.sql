-- Núcleo: perfiles, invitaciones, grupos y helpers de visibilidad.
-- Registro solo por invitación: un trigger en auth.users exige un código válido
-- (salvo el primer usuario de la instancia, que funda la red).

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Perfiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  handle        text not null unique check (handle ~ '^[a-z0-9_]{3,20}$'),
  display_name  text not null default '' check (char_length(display_name) <= 60),
  bio           text not null default '' check (char_length(bio) <= 280),
  avatar_url    text,
  accent        text not null default '#2DD4BF' check (accent ~ '^#[0-9A-Fa-f]{6}$'),
  banner        text not null default 'trail' check (banner in ('trail', 'aurora', 'grid', 'plain')),
  timezone      text not null default 'America/Costa_Rica',
  links         jsonb not null default '{}'::jsonb,
  -- Ganchos para reclutadores (diferido): el usuario decide si se muestra.
  headline      text not null default '' check (char_length(headline) <= 120),
  skills        text[] not null default '{}',
  open_to_work  boolean not null default false,
  created_at    timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- La red es cerrada (solo por invitación): todo miembro ve los perfiles.
create policy "perfiles visibles para miembros" on public.profiles
  for select to authenticated using (true);
create policy "cada quien edita su perfil" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- ---------------------------------------------------------------------------
-- Invitaciones
-- ---------------------------------------------------------------------------
create table public.invites (
  code        text primary key,
  created_by  uuid references auth.users (id) on delete set null,
  note        text not null default '' check (char_length(note) <= 80),
  max_uses    int not null default 1 check (max_uses between 1 and 100),
  uses        int not null default 0,
  expires_at  timestamptz not null default now() + interval '14 days',
  created_at  timestamptz not null default now()
);

alter table public.invites enable row level security;

create policy "veo mis invitaciones" on public.invites
  for select to authenticated using (created_by = auth.uid());
create policy "borro mis invitaciones" on public.invites
  for delete to authenticated using (created_by = auth.uid());
-- Se crean solo con create_invite(): no hay política de insert.

create or replace function public.create_invite(p_max_uses int default 1, p_days int default 14, p_note text default '')
returns public.invites
language plpgsql security definer set search_path = '' as $$
declare
  v public.invites;
begin
  if auth.uid() is null then
    raise exception 'Necesitás iniciar sesión';
  end if;
  insert into public.invites (code, created_by, note, max_uses, expires_at)
  values (
    upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 8)),
    auth.uid(),
    left(coalesce(p_note, ''), 80),
    greatest(1, least(coalesce(p_max_uses, 1), 100)),
    now() + make_interval(days => greatest(1, least(coalesce(p_days, 14), 90)))
  )
  returning * into v;
  return v;
end $$;

revoke all on function public.create_invite(int, int, text) from public, anon;
grant execute on function public.create_invite(int, int, text) to authenticated;

-- Valida el código antes de crear el usuario y lo consume.
create or replace function public.enforce_invite()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := upper(trim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));
  v_ok   boolean;
begin
  -- El primer usuario funda la red.
  if not exists (select 1 from auth.users) then
    return new;
  end if;

  update public.invites
     set uses = uses + 1
   where code = v_code
     and uses < max_uses
     and expires_at > now()
  returning true into v_ok;

  if v_ok is null then
    raise exception 'Aret es solo por invitación: código inválido o vencido'
      using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger enforce_invite
  before insert on auth.users
  for each row execute function public.enforce_invite();

-- Crea el perfil con un handle único a partir del pedido o del email.
create or replace function public.create_profile()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_base   text;
  v_handle text;
  v_n      int := 0;
begin
  v_base := lower(regexp_replace(
    coalesce(nullif(new.raw_user_meta_data ->> 'handle', ''), split_part(new.email, '@', 1), 'aret'),
    '[^a-zA-Z0-9_]', '', 'g'));
  -- Mínimo 3 caracteres (rellena con 0) y máximo 16, dejando lugar al sufijo numérico.
  v_base := substr(case when length(v_base) < 3 then rpad(v_base, 3, '0') else v_base end, 1, 16);
  v_handle := v_base;
  while exists (select 1 from public.profiles where handle = v_handle) loop
    v_n := v_n + 1;
    v_handle := v_base || v_n::text;
  end loop;

  insert into public.profiles (id, handle, display_name)
  values (new.id, v_handle, left(coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), v_handle), 60));
  return new;
end $$;

create trigger create_profile
  after insert on auth.users
  for each row execute function public.create_profile();

-- ---------------------------------------------------------------------------
-- Grupos
-- ---------------------------------------------------------------------------
create table public.groups (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 1 and 60),
  kind         text not null default 'friends' check (kind in ('friends', 'family', 'other')),
  color        text not null default '#2DD4BF' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  owner        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  invite_code  text not null unique default upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 10)),
  created_at   timestamptz not null default now()
);

create table public.group_members (
  group_id   uuid not null references public.groups (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       text not null default 'member' check (role in ('owner', 'member')),
  joined_at  timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index on public.group_members (user_id);

-- Helpers security definer: evitan la recursión de RLS en group_members.
create or replace function public.is_group_member(p_group uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members
     where group_id = p_group and user_id = auth.uid()
  );
$$;

create or replace function public.shares_group_with(p_user uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.group_members a
      join public.group_members b on b.group_id = a.group_id
     where a.user_id = auth.uid() and b.user_id = p_user
  );
$$;

-- Visibilidad común: private | circle (comparte algún grupo) | members (toda la red).
create or replace function public.can_see(p_owner uuid, p_visibility text)
returns boolean
language sql stable security definer set search_path = '' as $$
  select p_owner = auth.uid()
      or p_visibility = 'members'
      or (p_visibility = 'circle' and public.shares_group_with(p_owner));
$$;

revoke all on function public.is_group_member(uuid) from public, anon;
revoke all on function public.shares_group_with(uuid) from public, anon;
revoke all on function public.can_see(uuid, text) from public, anon;
grant execute on function public.is_group_member(uuid) to authenticated;
grant execute on function public.shares_group_with(uuid) to authenticated;
grant execute on function public.can_see(uuid, text) to authenticated;

alter table public.groups enable row level security;
alter table public.group_members enable row level security;

create policy "veo mis grupos" on public.groups
  for select to authenticated using (owner = auth.uid() or public.is_group_member(id));
create policy "creo grupos" on public.groups
  for insert to authenticated with check (owner = auth.uid());
create policy "el dueño edita" on public.groups
  for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
create policy "el dueño borra" on public.groups
  for delete to authenticated using (owner = auth.uid());

create policy "veo miembros de mis grupos" on public.group_members
  for select to authenticated using (public.is_group_member(group_id));
create policy "salgo o el dueño me saca" on public.group_members
  for delete to authenticated using (
    (user_id = auth.uid() and role <> 'owner')
    or exists (select 1 from public.groups g where g.id = group_id and g.owner = auth.uid() and user_id <> g.owner)
  );
-- Entrar a un grupo solo con join_group(); el dueño entra por trigger.

create or replace function public.add_group_owner()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.group_members (group_id, user_id, role) values (new.id, new.owner, 'owner');
  return new;
end $$;

create trigger add_group_owner
  after insert on public.groups
  for each row execute function public.add_group_owner();

create or replace function public.join_group(p_code text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_group uuid;
begin
  if auth.uid() is null then
    raise exception 'Necesitás iniciar sesión';
  end if;
  select id into v_group from public.groups where invite_code = upper(trim(p_code));
  if v_group is null then
    raise exception 'Código de grupo inválido' using errcode = 'P0001';
  end if;
  insert into public.group_members (group_id, user_id) values (v_group, auth.uid())
  on conflict do nothing;
  return v_group;
end $$;

revoke all on function public.join_group(text) from public, anon;
grant execute on function public.join_group(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: avatares públicos, cada quien escribe en su carpeta (uid/…)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

create policy "subo mi avatar" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "cambio mi avatar" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "borro mi avatar" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
