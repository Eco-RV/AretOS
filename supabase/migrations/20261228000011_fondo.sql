-- Fondo del grupo: ahorro común, todavía sin paseo. Aret no guarda ni mueve plata: es la cuenta
-- que lleva quien la guarda. Todos ven el total y las salidas; cada quien, solo sus aportes.
-- Probado en apps/web/src/shared/infrastructure/supabase/rls.test.ts.

create table public.group_funds (
  id          uuid primary key default gen_random_uuid(),
  -- Uno por grupo.
  group_id    uuid not null unique references public.groups (id) on delete cascade,
  -- Guarda la plata y es la única persona que anota.
  custodian   uuid not null default auth.uid() references auth.users (id) on delete restrict,
  created_at  timestamptz not null default now()
);

-- En colones. Un movimiento no se edita ni se borra: se anula con su motivo y se anota otro.
create table public.fund_entries (
  id           uuid primary key default gen_random_uuid(),
  -- Restrict: borrar el grupo no se lleva la cuenta de plata ajena.
  fund_id      uuid not null references public.group_funds (id) on delete restrict,
  -- in: aporte | refund: devolución a quien aportó | out: gasto del fondo
  kind         text not null check (kind in ('in', 'refund', 'out')),
  member       uuid references auth.users (id) on delete restrict,
  amount       bigint not null check (amount between 1 and 999999999),
  happened_on  date not null,
  note         text not null default '' check (char_length(note) <= 200),
  created_at   timestamptz not null default now(),
  voided_at    timestamptz,
  void_reason  text not null default '' check (char_length(void_reason) <= 200),
  constraint member_unless_out check ((kind = 'out') = (member is null)),
  constraint out_has_note check (kind <> 'out' or btrim(note) <> ''),
  constraint voided_has_reason check ((voided_at is not null) = (btrim(void_reason) <> ''))
);
create index on public.fund_entries (fund_id);
create index on public.fund_entries (member);

create or replace function public.is_fund_custodian(p_fund uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_funds f where f.id = p_fund and f.custodian = auth.uid() and public.is_group_member(f.group_id));
$$;

create or replace function public.can_see_fund(p_fund uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_funds f where f.id = p_fund and public.is_group_member(f.group_id));
$$;

revoke all on function public.is_fund_custodian(uuid), public.can_see_fund(uuid) from public, anon;
grant execute on function public.is_fund_custodian(uuid), public.can_see_fund(uuid) to authenticated;

alter table public.group_funds enable row level security;
alter table public.fund_entries enable row level security;

create policy "veo el fondo de mis grupos" on public.group_funds
  for select to authenticated using (public.is_group_member(group_id));
create policy "lo abre el dueño del grupo, y guarda la plata" on public.group_funds
  for insert to authenticated with check (
    custodian = auth.uid() and exists (select 1 from public.groups g where g.id = group_id and g.owner = auth.uid())
  );

-- Lo propio se sigue viendo aunque la persona salga del grupo.
create policy "veo lo mío y las salidas; quien guarda ve todo" on public.fund_entries
  for select to authenticated using (
    member = auth.uid() or (kind = 'out' and public.can_see_fund(fund_id)) or public.is_fund_custodian(fund_id)
  );

revoke all on public.group_funds, public.fund_entries from public, anon, authenticated;
grant select on public.group_funds, public.fund_entries to authenticated;
grant insert (group_id) on public.group_funds to authenticated;
grant all on public.group_funds, public.fund_entries to service_role;

-- Lo que hay según lo anotado. Interna.
create or replace function public.fund_balance(p_fund uuid)
returns bigint
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(case when kind = 'in' then amount else -amount end), 0)::bigint
    from public.fund_entries where fund_id = p_fund and voided_at is null;
$$;
revoke all on function public.fund_balance(uuid) from public, anon, authenticated;

-- Totales para todo el grupo, sin decir quién aportó, cuántos ni cuándo.
create or replace function public.fund_totals(p_fund uuid)
returns table (contributed bigint, spent bigint)
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(case e.kind when 'in' then e.amount when 'refund' then -e.amount end), 0)::bigint,
         coalesce(sum(e.amount) filter (where e.kind = 'out'), 0)::bigint
    from public.fund_entries e
   where e.fund_id = p_fund and e.voided_at is null and public.can_see_fund(p_fund);
$$;

create or replace function public.add_fund_entry(p_fund uuid, p_kind text, p_member uuid, p_amount bigint, p_on date, p_note text default '')
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_group uuid;
  v_given bigint;
  v_id    uuid;
begin
  if not public.is_fund_custodian(p_fund) then
    raise exception 'Solo anota quien guarda la plata' using errcode = 'P0001';
  end if;
  -- Bloquea el fondo: dos salidas a la vez no lo dejan en negativo.
  select group_id into v_group from public.group_funds where id = p_fund for update;
  if p_on > (now() at time zone 'America/Costa_Rica')::date then
    raise exception 'La fecha no puede ser futura' using errcode = 'P0001';
  end if;
  if p_kind = 'in' and not exists (select 1 from public.group_members where group_id = v_group and user_id = p_member) then
    raise exception 'Esa persona no está en el grupo' using errcode = 'P0001';
  end if;
  if p_kind = 'refund' then
    select coalesce(sum(case kind when 'in' then amount else -amount end), 0) into v_given
      from public.fund_entries where fund_id = p_fund and member = p_member and voided_at is null;
    if p_amount > v_given then
      raise exception 'Es más de lo que aportó esa persona' using errcode = 'P0001';
    end if;
  end if;
  if p_kind <> 'in' and p_amount > public.fund_balance(p_fund) then
    raise exception 'En el fondo no hay tanta plata' using errcode = 'P0001';
  end if;
  insert into public.fund_entries (fund_id, kind, member, amount, happened_on, note)
  values (p_fund, p_kind, p_member, p_amount, p_on, btrim(coalesce(p_note, '')))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.void_fund_entry(p_entry uuid, p_reason text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v public.fund_entries;
begin
  select * into v from public.fund_entries where id = p_entry;
  if v.id is null or not public.is_fund_custodian(v.fund_id) then
    raise exception 'Solo anula quien guarda la plata' using errcode = 'P0001';
  end if;
  perform 1 from public.group_funds where id = v.fund_id for update;
  update public.fund_entries set voided_at = now(), void_reason = btrim(coalesce(p_reason, '')) where id = p_entry and voided_at is null;
  if public.fund_balance(v.fund_id) < 0 then
    raise exception 'Sin ese aporte, lo gastado sería más que lo que hay. Anulá primero la salida.' using errcode = 'P0001';
  end if;
  if v.kind = 'in' and (select coalesce(sum(case kind when 'in' then amount else -amount end), 0) from public.fund_entries
      where fund_id = v.fund_id and member = v.member and voided_at is null) < 0 then
    raise exception 'A esa persona ya se le devolvió más que lo que quedaría. Anulá primero la devolución.' using errcode = 'P0001';
  end if;
end $$;

revoke all on function public.fund_totals(uuid) from public, anon;
revoke all on function public.add_fund_entry(uuid, text, uuid, bigint, date, text) from public, anon;
revoke all on function public.void_fund_entry(uuid, text) from public, anon;
grant execute on function public.fund_totals(uuid), public.add_fund_entry(uuid, text, uuid, bigint, date, text), public.void_fund_entry(uuid, text) to authenticated;
