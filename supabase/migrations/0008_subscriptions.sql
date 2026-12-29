-- Paid trial, then a monthly plan. The admin sets the prices; Razorpay collects through UPI Autopay or card.
-- Everything stays free while app_plan.enabled is false. Only Edge Functions (service role) write to these tables.
create table public.app_plan (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  trial_paise int not null default 900 check (trial_paise between 100 and 100000),
  trial_days int not null default 7 check (trial_days between 1 and 90),
  monthly_paise int not null default 29900 check (monthly_paise between 100 and 1000000),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
insert into public.app_plan default values;

create table public.subscriptions (
  id text primary key,                -- Razorpay subscription id
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null default 'razorpay',
  status text not null default 'created', -- Razorpay's own word: created, authenticated, active, pending, halted, cancelled, ...
  trial_paise int,                    -- null when the person had already used the trial
  monthly_paise int not null,         -- the price this person agreed to; later price changes do not touch it
  trial_ends_at timestamptz,
  paid_until timestamptz,             -- null until the first payment
  pay_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.subscriptions (user_id, created_at desc);

-- A Razorpay plan has a fixed price, so each new monthly price gets its own plan (test and live keys differ).
create table public.provider_plans (
  key_id text not null, monthly_paise int not null, plan_id text not null,
  primary key (key_id, monthly_paise)
);

alter table public.app_plan enable row level security;
alter table public.subscriptions enable row level security;
alter table public.provider_plans enable row level security;
revoke all on public.app_plan, public.subscriptions, public.provider_plans from anon, authenticated;
grant select on public.app_plan, public.subscriptions to authenticated;
create policy app_plan_read on public.app_plan for select to authenticated using (true);
create policy subscriptions_read on public.subscriptions for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

-- Two days of grace while a renewal is being collected, none once it is cancelled.
create function public.has_access(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not coalesce((select enabled from public.app_plan), false)
    or coalesce((select is_admin from public.profiles where id = p_user), false)
    or exists (select 1 from public.subscriptions s where s.user_id = p_user
      and s.paid_until + case when s.status in ('authenticated','active','pending') then interval '2 days' else interval '0' end > now())
$$;
create function public.trial_used(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.subscriptions where user_id = p_user and paid_until is not null)
$$;

create function public.my_plan() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'enabled', p.enabled, 'trial_paise', p.trial_paise, 'trial_days', p.trial_days, 'monthly_paise', p.monthly_paise,
    'trial', not public.trial_used(auth.uid()), 'access', public.has_access(auth.uid()),
    'sub', (select jsonb_build_object('status', s.status, 'monthly_paise', s.monthly_paise, 'trial_ends_at', s.trial_ends_at, 'paid_until', s.paid_until)
            from public.subscriptions s where s.user_id = auth.uid() and s.paid_until is not null
            order by s.status in ('authenticated','active','pending') desc, s.paid_until desc limit 1))
  from public.app_plan p where auth.uid() is not null
$$;
revoke execute on function public.has_access(uuid), public.trial_used(uuid), public.my_plan() from public, anon, authenticated;
grant execute on function public.has_access(uuid), public.trial_used(uuid) to service_role;
grant execute on function public.my_plan() to authenticated;
