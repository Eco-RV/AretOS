-- Una foto por publicación, en un bucket privado. La ve quien puede ver la publicación.
-- Probado en apps/web/src/shared/infrastructure/supabase/rls.test.ts.

alter table public.activity add column photo_path text;

-- Ruta: <autor>/<publicación>/<archivo>. Atar la ruta a la fila impide publicar la foto de otra persona como propia.
alter table public.activity add constraint photo_belongs_to_post check (
  photo_path is null
  or (kind = 'post' and starts_with(photo_path, actor::text || '/' || id::text || '/'))
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-photos', 'post-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

create policy "subo fotos a mi carpeta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'post-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "borro mis fotos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'post-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- La subconsulta pasa por la RLS de activity: sin acceso a la publicación no hay foto.
-- El dueño también ve las suyas sin publicar, para poder borrarlas.
create policy "veo fotos de publicaciones visibles" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'post-photos'
    and (
      (storage.foldername(objects.name))[1] = auth.uid()::text
      or exists (select 1 from public.activity a where a.photo_path = objects.name)
    )
  );

create index on public.activity (photo_path) where photo_path is not null;
