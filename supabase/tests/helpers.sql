-- دوال مساعدة للاختبارات (تُحمَّل مرة واحدة قبل ملفات *.test.sql).
\set ON_ERROR_STOP on
\set QUIET on

create schema if not exists t;
grant usage on schema t to public;

create or replace function t.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid::text, ''), false);
  execute 'set role authenticated';
end $$;

create or replace function t.as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', '', false);
  execute 'set role anon';
end $$;

create or replace function t.as_service() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', '', false);
  execute 'reset role';
end $$;

create or replace function t.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAIL: %', msg; end if;
  raise notice 'ok - %', msg;
end $$;

-- يتوقع أن ينفّذ النص ويُرفض (42501 أو 23514 أو 23505).
create or replace function t.denied(sql text, msg text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when sqlstate '42501' or sqlstate '23514' or sqlstate '23505' then
    raise notice 'ok - % (رُفض كما ينبغي)', msg;
    return;
  end;
  raise exception 'FAIL: % (نُفّذ ولم يُرفض)', msg;
end $$;

