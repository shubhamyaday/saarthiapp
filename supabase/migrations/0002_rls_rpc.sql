alter table public.profiles enable row level security;
alter table public.agents enable row level security;
alter table public.guides enable row level security;
alter table public.sessions enable row level security;
alter table public.messages enable row level security;
alter table public.reviews enable row level security;
alter table public.wallet_txns enable row level security;
alter table public.safety_events enable row level security;
alter table public.kb_entries enable row level security;
alter table public.kb_gaps enable row level security;

-- profiles: own row; users cannot touch is_admin (column-level grants)
create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated, anon;
grant update (name, language, dob, tob, birth_place, gender, city, notes) on public.profiles to authenticated;

-- catalogue
create policy agents_read on public.agents for select to authenticated using (true);
create policy guides_read on public.guides for select to authenticated using (status = 'live' or public.is_admin());
create policy guides_admin_write on public.guides for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke insert, update, delete on public.guides from anon;

-- conversations
create policy sessions_select on public.sessions for select to authenticated using (user_id = auth.uid());
create policy sessions_insert on public.sessions for insert to authenticated with check (user_id = auth.uid() and ended_at is null);
revoke update, delete on public.sessions from authenticated, anon;
create policy messages_select on public.messages for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.messages from authenticated, anon;

-- reviews: read own (admin reads all); writes only through submit_review()
create policy reviews_select on public.reviews for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy reviews_admin_update on public.reviews for update to authenticated using (public.is_admin()) with check (public.is_admin());
revoke insert, delete on public.reviews from authenticated, anon;

-- wallet: read own; all writes server-side
create policy wallet_select on public.wallet_txns for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.wallet_txns from authenticated, anon;

-- admin-only tables
create policy safety_admin on public.safety_events for select to authenticated using (public.is_admin());
create policy kb_admin on public.kb_entries for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy kbgaps_admin on public.kb_gaps for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.safety_events, public.kb_entries, public.kb_gaps from anon;

-- end a chat
create or replace function public.end_session(p_session uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.sessions set ended_at = coalesce(ended_at, now()) where id = p_session and user_id = auth.uid();
  if not found then raise exception 'session not found'; end if;
end $$;

-- rate a finished chat: 1-5, one per session; updates the guide's average counters
create or replace function public.submit_review(p_session uuid, p_rating int, p_comment text default null) returns void
language plpgsql security definer set search_path = public as $$
declare s public.sessions;
begin
  if p_rating is null or p_rating < 1 or p_rating > 5 then raise exception 'rating must be 1 to 5'; end if;
  select * into s from public.sessions where id = p_session and user_id = auth.uid();
  if not found then raise exception 'session not found'; end if;
  if s.ended_at is null then raise exception 'end the chat before rating it'; end if;
  insert into public.reviews (session_id, user_id, agent_id, guide_id, rating, comment)
  values (p_session, auth.uid(), s.agent_id, s.guide_id, p_rating, nullif(left(btrim(coalesce(p_comment,'')), 500), ''));
  if s.guide_id is not null then
    update public.guides set rating_sum = rating_sum + p_rating, rating_count = rating_count + 1 where id = s.guide_id;
  end if;
exception when unique_violation then raise exception 'already reviewed';
end $$;

-- functions are callable by signed-in users only
revoke execute on function public.end_session(uuid), public.submit_review(uuid,int,text), public.wallet_balance(), public.is_admin() from public, anon;
grant execute on function public.end_session(uuid), public.submit_review(uuid,int,text), public.wallet_balance(), public.is_admin() to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- knowledge search used by the chat function (service role only)
create or replace function public.kb_search(p_category text, p_query text, p_k int default 3, p_allow_draft boolean default false)
returns table (id uuid, title text, body text, citation text, rank real)
language sql stable security definer set search_path = public as $$
  select e.id, e.title, e.body, e.citation, ts_rank_cd(e.fts, q.q)::real
  from public.kb_entries e, (select websearch_to_tsquery('simple', replace(btrim(p_query), ' ', ' or ')) as q) q
  where e.category = p_category and (e.status = 'approved' or (p_allow_draft and e.status in ('draft','in_review')))
    and e.fts @@ q.q
  order by 5 desc limit greatest(1, least(p_k, 5))
$$;
revoke execute on function public.kb_search(text,text,int,boolean) from public, anon, authenticated;
