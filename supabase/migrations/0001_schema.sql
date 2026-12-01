-- Saarthi core schema. All tables have RLS on (see 0002). Money is integer paise.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text, language text default 'hinglish',
  dob text, tob text, birth_place text, gender text, city text, notes text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.agents (
  id text primary key, name text not null, title text not null, tagline text not null, accent text not null,
  voice_gender text not null default 'f', speech_rate real not null default 1.0, sort_order int not null default 0,
  greetings jsonb not null default '{}'::jsonb, handoffs text[] not null default '{}'
);

create table public.guides (
  id text primary key,
  category text not null references public.agents(id),
  name text not null check (char_length(name) between 2 and 60),
  tagline text not null default '', about text not null default '',
  gender text not null default 'female', age int check (age between 18 and 90),
  languages text[] not null default '{}', topics text[] not null default '{}', starter_questions text[] not null default '{}',
  style text not null default '', voice_gender text not null default 'f', speech_rate real not null default 1.0,
  photo_url text, status text not null default 'live' check (status in ('draft','live','hidden')),
  sort_order int not null default 100,
  rating_sum int not null default 0, rating_count int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.guides (category, status, sort_order);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  agent_id text not null references public.agents(id),
  guide_id text references public.guides(id),
  channel text not null default 'chat' check (channel in ('chat','voice')),
  language text, handoff_note text,
  created_at timestamptz not null default now(), ended_at timestamptz
);
create index on public.sessions (user_id, created_at desc);

create table public.messages (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null, meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index on public.messages (session_id, created_at);
create index on public.messages (user_id, created_at desc);

create table public.reviews (
  session_id uuid primary key references public.sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  agent_id text not null, guide_id text,
  rating int not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 500),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.wallet_txns (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_paise bigint not null check (amount_paise <> 0),
  kind text not null check (kind in ('topup','charge','refund','adjust')),
  ref text not null unique, note text,
  created_at timestamptz not null default now()
);
create index on public.wallet_txns (user_id, created_at desc);

create table public.safety_events (
  id bigint generated always as identity primary key,
  user_id uuid, session_id uuid, agent_id text, channel text, level int, categories text[], excerpt text,
  human_requested boolean not null default false, status text not null default 'open',
  created_at timestamptz not null default now()
);

create or replace function public.imm_arr_text(a text[]) returns text language sql immutable parallel safe as $$ select array_to_string(a, ' ') $$;

create table public.kb_entries (
  id uuid primary key default gen_random_uuid(),
  category text not null references public.agents(id),
  title text not null check (char_length(title) between 3 and 120),
  body text not null check (char_length(body) between 20 and 1500),
  tags text[] not null default '{}',
  source_kind text not null default 'original' check (source_kind in ('original','public_domain','licensed')),
  citation text not null default '', license_note text not null default '', author text not null default '',
  status text not null default 'draft' check (status in ('draft','in_review','approved','retired')),
  version int not null default 1, reviewer text, reviewed_at timestamptz, hits int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  fts tsvector generated always as (
    setweight(to_tsvector('simple', coalesce(title,'')), 'A') ||
    setweight(to_tsvector('simple', public.imm_arr_text(tags)), 'A') ||
    setweight(to_tsvector('simple', coalesce(body,'')), 'B')) stored
);
create index on public.kb_entries using gin (fts);
create index on public.kb_entries (category, status);

create table public.kb_gaps (
  key text primary key, category text not null, query text not null,
  count int not null default 1, last_at timestamptz not null default now()
);

-- profile row on signup
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name) values (new.id, nullif(new.raw_user_meta_data->>'name',''))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.wallet_balance() returns bigint
language sql stable security invoker set search_path = public as $$
  select coalesce(sum(amount_paise), 0)::bigint from public.wallet_txns where user_id = auth.uid()
$$;
