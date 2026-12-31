-- Tryretry: one row of progress for each account.
-- Paste all of this into Supabase > SQL Editor and press Run. Running it again is safe.

create table if not exists public.progress (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 1000000),
  version integer not null default 1
);

-- Nobody can read or change a row unless a rule below allows it.
alter table public.progress enable row level security;
revoke all on public.progress from anon, authenticated;
grant select, insert, update on public.progress to authenticated;

drop policy if exists "Read your own progress" on public.progress;
create policy "Read your own progress" on public.progress
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Add your own progress" on public.progress;
create policy "Add your own progress" on public.progress
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Update your own progress" on public.progress;
create policy "Update your own progress" on public.progress
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
