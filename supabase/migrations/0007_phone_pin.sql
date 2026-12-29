-- Phone + 4-digit PIN sign-in. Only the phone-auth Edge Function (service role) can call these functions.
-- A PIN has 10,000 values, so the lockouts below are what keeps accounts safe. Do not loosen them.
create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.phone_pins (
  phone text primary key check (phone ~ '^91[6-9][0-9]{9}$'),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  pin_hash text not null,
  fails int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);
create table private.throttle (key text primary key, hits int not null, since timestamptz not null default now());
alter table private.phone_pins enable row level security;
alter table private.throttle enable row level security;

-- Counts one hit and says whether the key is still within its hourly limit.
create function public.throttle_hit(p_key text, p_limit int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from private.throttle where since < now() - interval '1 hour';
  insert into private.throttle as t (key, hits) values (p_key, 1)
    on conflict (key) do update set hits = t.hits + 1 returning t.hits into n;
  return n <= p_limit;
end $$;

-- 5 wrong tries lock the number for 15 minutes, 10 for an hour, then one try a day until the right PIN is used.
create function public.pin_check(p_phone text, p_pin text) returns table (status text, user_id uuid, wait_seconds int)
language plpgsql security definer set search_path = '' as $$
declare r private.phone_pins; lock_for interval;
begin
  select * into r from private.phone_pins p where p.phone = p_phone for update;
  if not found then
    perform extensions.crypt(p_pin, extensions.gen_salt('bf', 8)); -- same work as a real check
    return query select 'wrong'::text, null::uuid, 0; return;
  end if;
  if r.locked_until > now() then
    return query select 'locked'::text, null::uuid, ceil(extract(epoch from r.locked_until - now()))::int; return;
  end if;
  if r.pin_hash = extensions.crypt(p_pin, r.pin_hash) then
    update private.phone_pins p set fails = 0, locked_until = null where p.phone = p_phone;
    return query select 'ok'::text, r.user_id, 0; return;
  end if;
  lock_for := case when r.fails + 1 = 5 then interval '15 minutes' when r.fails + 1 = 10 then interval '1 hour' when r.fails + 1 > 10 then interval '1 day' end;
  update private.phone_pins p set fails = p.fails + 1, locked_until = now() + lock_for where p.phone = p_phone;
  return query select case when lock_for is null then 'wrong' else 'locked' end, null::uuid, coalesce(extract(epoch from lock_for)::int, 0);
end $$;

create function public.pin_set(p_phone text, p_user uuid, p_pin text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_pin !~ '^[0-9]{4}$' then raise exception 'bad pin'; end if;
  insert into private.phone_pins (phone, user_id, pin_hash) values (p_phone, p_user, extensions.crypt(p_pin, extensions.gen_salt('bf', 8))) on conflict do nothing;
  return found;
end $$;

revoke execute on function public.throttle_hit(text,int), public.pin_check(text,text), public.pin_set(text,uuid,text) from public, anon, authenticated;
grant execute on function public.throttle_hit(text,int), public.pin_check(text,text), public.pin_set(text,uuid,text) to service_role;
