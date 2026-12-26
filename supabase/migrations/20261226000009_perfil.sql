-- Perfil nuevo: sin nombre inventado y con un color distinto al de los demás.
-- Probado en apps/web/src/shared/infrastructure/supabase/rls.test.ts.

-- Igual que en la migración 1, salvo display_name y accent.
create or replace function public.create_profile()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_base   text;
  v_handle text;
  v_accent text;
  v_n      int := 0;
begin
  v_base := lower(regexp_replace(
    coalesce(nullif(new.raw_user_meta_data ->> 'handle', ''), split_part(new.email, '@', 1), 'aret'),
    '[^a-zA-Z0-9_]', '', 'g'));
  v_base := substr(case when length(v_base) < 3 then rpad(v_base, 3, '0') else v_base end, 1, 16);
  v_handle := v_base;
  while exists (select 1 from public.profiles where handle = v_handle) loop
    v_n := v_n + 1;
    v_handle := v_base || v_n::text;
  end loop;

  -- El menos usado de accentPresets (modules/profile/domain/profile.ts): el color identifica a cada quien.
  select c.accent into v_accent
    from unnest(array['#2DD4BF', '#60A5FA', '#A78BFA', '#F472B6', '#FB923C', '#FACC15', '#4ADE80', '#F87171']) with ordinality as c (accent, n)
    left join public.profiles p on upper(p.accent) = c.accent
   group by c.accent, c.n
   order by count(p.id), c.n
   limit 1;

  -- Sin nombre, la app lo pide al entrar y mientras tanto muestra el usuario.
  insert into public.profiles (id, handle, display_name, accent)
  values (new.id, v_handle, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 60), v_accent);
  return new;
end $$;

-- Quien nunca puso su nombre tenía ahí una copia del usuario.
update public.profiles set display_name = '' where display_name = handle;

-- Para borrar un archivo, Storage necesita poder verlo.
create policy "veo mis avatares" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
