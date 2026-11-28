-- 表权限与行级策略一起生效。每个账号只能操作自己的云存档。
begin;

revoke all on table public.user_saves from anon;
revoke all on table public.user_saves from public, authenticated;
grant select, insert, update, delete on table public.user_saves to authenticated;

alter table public.user_saves enable row level security;

drop policy if exists "Users can read own save" on public.user_saves;
create policy "Users can read own save" on public.user_saves
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can insert own save" on public.user_saves;
create policy "Users can insert own save" on public.user_saves
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update own save" on public.user_saves;
create policy "Users can update own save" on public.user_saves
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete own save" on public.user_saves;
create policy "Users can delete own save" on public.user_saves
  for delete to authenticated using (auth.uid() = user_id);

notify pgrst, 'reload schema';

commit;
