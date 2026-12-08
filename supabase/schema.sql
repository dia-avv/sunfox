-- Sunfox database. Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Safe to run more than once.

create table if not exists public.blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  area text not null check (area in ('school','athlio','icon','projects','work','life','people','me')),
  who text check (who in ('him','friends')),
  day date not null,
  start_min int check (start_min between 0 and 1439),
  duration_min int not null default 60 check (duration_min between 5 and 1440),
  locked boolean not null default false,
  fixed boolean not null default false,
  status text not null default 'planned' check (status in ('planned','done','dropped')),
  moved_count int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists blocks_user_day on public.blocks (user_id, day);

create table if not exists public.settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  targets jsonb not null default '{"him":3,"friends":2,"me":3}',
  checkin_time text not null default '21:30',
  day_start int not null default 480,
  day_end int not null default 1320,
  updated_at timestamptz not null default now()
);

-- Row level security: each person only ever sees their own rows.
alter table public.blocks enable row level security;
alter table public.settings enable row level security;

drop policy if exists "own blocks" on public.blocks;
create policy "own blocks" on public.blocks
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "own settings" on public.settings;
create policy "own settings" on public.settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
