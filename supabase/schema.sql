-- Nodewise cloud sync: one row of progress per signed-in user.
-- Run once in the Supabase SQL editor. Row Level Security keeps every user to their own row.
create table public.progress (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  constraint progress_size check (pg_column_size(data) < 2000000)
);
alter table public.progress enable row level security;
revoke all on public.progress from anon;
create policy "read own"   on public.progress for select to authenticated using ((select auth.uid()) = user_id);
create policy "insert own" on public.progress for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own" on public.progress for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own" on public.progress for delete to authenticated using ((select auth.uid()) = user_id);
