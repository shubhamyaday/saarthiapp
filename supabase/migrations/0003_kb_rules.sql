-- Knowledge-base review rules enforced in the database, so no client can bypass them.
create or replace function public.kb_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare txt text; bad constant text :=
  '\y(will die|will be dead|early death|premature death|death of (a |the |your )?(spouse|husband|wife|parent|child|native)|cursed?|doomed|guarantee[sd]?|definitely will|will divorce|ruin(ed)? for life|certified|licen[sc]ed|accredited|ph\.?d|doctorate|mbbs|decades? of|award[- ]winning|gold medal|graduate of|alumn\w*)\y';
begin
  txt := coalesce(new.title,'') || ' ' || coalesce(new.body,'');
  if txt ~* bad or txt ~* '\d+\s*\+?\s*(years?|yrs?)\s+(of\s+)?(experience|practice)' then
    raise exception 'note contains a forbidden prediction, guarantee or credential claim';
  end if;
  if new.source_kind in ('public_domain','licensed') and btrim(coalesce(new.citation,'')) = '' then
    raise exception 'citation is required for public_domain or licensed sources';
  end if;
  if new.source_kind = 'licensed' and btrim(coalesce(new.license_note,'')) = '' then
    raise exception 'license_note is required for licensed sources';
  end if;
  if tg_op = 'INSERT' then
    new.status := 'draft'; new.version := 1; new.reviewer := null; new.reviewed_at := null; new.hits := 0;
    new.created_at := now(); new.updated_at := now();
    return new;
  end if;
  new.hits := old.hits; new.created_at := old.created_at; new.updated_at := now();
  if new.status is distinct from old.status then
    if not ((old.status = 'draft' and new.status in ('in_review','retired')) or
            (old.status = 'in_review' and new.status in ('approved','draft','retired')) or
            (old.status = 'approved' and new.status in ('retired','in_review')) or
            (old.status = 'retired' and new.status = 'draft')) then
      raise exception 'cannot move from % to %', old.status, new.status;
    end if;
    if new.status = 'approved' then
      if btrim(coalesce(new.reviewer,'')) = '' then raise exception 'a named reviewer is required to approve'; end if;
      new.reviewed_at := now();
    elsif new.status in ('draft','in_review') then
      new.reviewer := null; new.reviewed_at := null;
    end if;
  elsif (new.title, new.body, new.tags, new.source_kind, new.citation, new.license_note) is distinct from
        (old.title, old.body, old.tags, old.source_kind, old.citation, old.license_note) then
    new.version := old.version + 1;
    if old.status in ('approved','in_review') then new.status := 'in_review'; new.reviewer := null; new.reviewed_at := null; end if;
  else
    new.reviewer := old.reviewer; new.reviewed_at := old.reviewed_at;
  end if;
  return new;
end $$;
create trigger kb_guard_trg before insert or update on public.kb_entries for each row execute function public.kb_guard();
revoke execute on function public.kb_guard() from public, anon, authenticated;

create or replace function public.kb_log_gap(p_category text, p_query text) returns void
language sql security definer set search_path = public as $$
  insert into public.kb_gaps (key, category, query)
  select p_category || '|' || (select string_agg(w, ' ' order by w) from (select distinct lower(w) w from regexp_split_to_table(left(p_query,200), '\s+') w where w <> '') s), p_category, left(p_query,200)
  on conflict (key) do update set count = kb_gaps.count + 1, last_at = now()
$$;
create or replace function public.kb_bump_hits(p_ids uuid[]) returns void
language sql security definer set search_path = public as $$
  update public.kb_entries set hits = hits + 1 where id = any(p_ids)
$$;
revoke execute on function public.kb_log_gap(text,text), public.kb_bump_hits(uuid[]) from public, anon, authenticated;
