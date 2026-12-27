-- 保活函数：.github/workflows/supabase-keepalive.yml 每天调用一次，避免免费项目因 7 天无访问被暂停。
-- 只返回当前时间，不读写任何玩家数据。可重复执行。
begin;

create or replace function public.keepalive() returns timestamptz
language sql volatile security invoker set search_path = '' as $$ select pg_catalog.now() $$;
revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon, authenticated;

notify pgrst, 'reload schema';

commit;
