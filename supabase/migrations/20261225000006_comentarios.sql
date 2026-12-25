-- Comentarios del feed. Los ve quien puede ver la publicación.
-- Probado en apps/web/src/shared/infrastructure/supabase/rls.test.ts.

create table public.comments (
  id           uuid primary key default gen_random_uuid(),
  activity_id  uuid not null references public.activity (id) on delete cascade,
  author       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body         text not null check (char_length(btrim(body)) between 1 and 500),
  created_at   timestamptz not null default now()
);

create index on public.comments (activity_id, created_at);

alter table public.comments enable row level security;

-- Las subconsultas pasan por la RLS de activity.
create policy "veo comentarios de lo que veo" on public.comments
  for select to authenticated using (exists (select 1 from public.activity a where a.id = activity_id));
create policy "comento lo que veo" on public.comments
  for insert to authenticated with check (
    author = auth.uid() and exists (select 1 from public.activity a where a.id = activity_id)
  );
create policy "borro mis comentarios y los de mis publicaciones" on public.comments
  for delete to authenticated using (
    author = auth.uid()
    or exists (select 1 from public.activity a where a.id = activity_id and a.actor = auth.uid())
  );

revoke all on public.comments from public, anon, authenticated;
-- Solo estas columnas: autor y fecha los pone la base. Un comentario no se edita.
grant select, delete on public.comments to authenticated;
grant insert (activity_id, body) on public.comments to authenticated;
grant all on public.comments to service_role;
