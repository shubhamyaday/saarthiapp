-- 41-day practices. One row per practice; log is {"2026-12-29": [mantra, kindness, step]}.
create table public.sankalps (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  concern text not null check (concern in ('work','study','marriage','money','home')),
  plan jsonb not null check (octet_length(plan::text) < 2000),
  log jsonb not null default '{}'::jsonb check (jsonb_typeof(log) = 'object' and octet_length(log::text) < 40000),
  reminder text check (reminder ~ '^[0-2][0-9]:[0-5][0-9]$'),
  status text not null default 'active' check (status in ('active','done','ended')),
  started_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.sankalps (user_id, updated_at desc);

alter table public.sankalps enable row level security;
revoke all on public.sankalps from anon;
grant select, insert, update, delete on public.sankalps to authenticated;
create policy sankalps_own on public.sankalps for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
