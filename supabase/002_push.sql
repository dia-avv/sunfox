-- Sunfox: push reminders. Paste into Supabase → SQL Editor → Run. Safe to run more than once.

alter table public.settings add column if not exists tz text not null default 'Europe/Copenhagen';
alter table public.settings add column if not exists last_push_day date;

create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

drop policy if exists "own subscriptions" on public.push_subscriptions;
create policy "own subscriptions" on public.push_subscriptions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
