-- Sunfox: everyone defines their own categories (people time, me time, task areas).
-- Paste into Supabase → SQL Editor → Run. Safe to run more than once.

-- categories are now free-form ids instead of a fixed list
alter table public.blocks drop constraint if exists blocks_area_check;
alter table public.blocks drop constraint if exists blocks_who_check;

-- old people-time blocks: the person becomes the category
update public.blocks set area = coalesce(who, 'family'), who = null where area = 'people';

-- each person's own category list
alter table public.settings add column if not exists categories jsonb;
