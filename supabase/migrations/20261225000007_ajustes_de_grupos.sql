-- Ajustes de un grupo: editarlo, cambiar su código y sacar gente.
-- Probado en apps/web/src/shared/infrastructure/supabase/rls.test.ts.

-- El cliente escribe solo estas columnas: dueño y código los pone la base.
revoke insert, update on public.groups from authenticated;
grant insert (name, kind, color), update (name, kind, color) on public.groups to authenticated;

-- El código anterior deja de servir; quien ya está en el grupo sigue.
create or replace function public.rotate_group_code(p_group uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_code text;
begin
  update public.groups
     set invite_code = upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 10))
   where id = p_group and owner = auth.uid()
  returning invite_code into v_code;
  if v_code is null then
    raise exception 'Solo el dueño puede cambiar el código' using errcode = 'P0001';
  end if;
  return v_code;
end $$;

revoke all on function public.rotate_group_code(uuid) from public, anon;
grant execute on function public.rotate_group_code(uuid) to authenticated;

-- Al salir alguien, deja de contar en los planes futuros del grupo.
-- Si lo sacaron, el código que conocía deja de servir.
create or replace function public.after_group_member_left()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.event_rsvps r
   using public.events e
   where e.id = r.event_id and r.user_id = old.user_id
     and e.group_id = old.group_id and e.visibility = 'group'
     and e.owner <> old.user_id and e.starts_at > now();
  if auth.uid() <> old.user_id then
    update public.groups
       set invite_code = upper(substr(encode(extensions.gen_random_bytes(6), 'hex'), 1, 10))
     where id = old.group_id;
  end if;
  return null;
end $$;

create trigger after_group_member_left
  after delete on public.group_members
  for each row execute function public.after_group_member_left();
