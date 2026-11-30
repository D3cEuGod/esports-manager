-- 存档位 2、3 的云端表（存档 1 仍在 user_saves，旧版客户端不受影响）
-- 使用方式：Supabase Dashboard -> SQL Editor 新建查询，粘贴全部内容并点击 Run。可重复执行。
begin;

create table if not exists public.user_save_slots (
  user_id uuid not null references auth.users(id) on delete cascade,
  slot smallint not null check (slot between 2 and 3),
  save_data jsonb not null,
  summary jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, slot)
);

revoke all on table public.user_save_slots from anon;
revoke all on table public.user_save_slots from public, authenticated;
grant select, insert, update, delete on table public.user_save_slots to authenticated;

alter table public.user_save_slots enable row level security;

drop policy if exists "Users can read own save slots" on public.user_save_slots;
create policy "Users can read own save slots" on public.user_save_slots
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can insert own save slots" on public.user_save_slots;
create policy "Users can insert own save slots" on public.user_save_slots
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update own save slots" on public.user_save_slots;
create policy "Users can update own save slots" on public.user_save_slots
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete own save slots" on public.user_save_slots;
create policy "Users can delete own save slots" on public.user_save_slots
  for delete to authenticated using (auth.uid() = user_id);

notify pgrst, 'reload schema';

commit;
