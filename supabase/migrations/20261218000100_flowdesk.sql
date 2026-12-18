begin;

create schema if not exists flowdesk_private;
revoke all on schema flowdesk_private from public, anon, authenticated;
grant usage on schema flowdesk_private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'Creator' check (role in ('Creator', 'Reviewer')),
  display_name text not null check (char_length(display_name) between 1 and 120)
);

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles(id),
  creator_name text not null,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  description text not null check (char_length(btrim(description)) between 10 and 2000),
  category text not null check (category in ('IT Equipment', 'Software', 'Finance', 'Operations', 'Other')),
  priority text not null check (priority in ('Low', 'Medium', 'High')),
  status text not null default 'Draft' check (status in ('Draft', 'Submitted', 'Approved', 'Rejected', 'Cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  check (status = 'Cancelled' or ((status = 'Draft') = (submitted_at is null)))
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.requests(id),
  reviewer_id uuid not null references public.profiles(id),
  decision text not null check (decision in ('Approved', 'Rejected')),
  comment text check (char_length(comment) <= 2000),
  created_at timestamptz not null default now()
);

create index requests_owner_idx on public.requests(created_by, created_at desc, id);
create index requests_queue_idx on public.requests(submitted_at, id) where status = 'Submitted';
create index reviews_history_idx on public.reviews(reviewer_id, created_at desc, id);

-- Sign-up metadata is user-controlled and supplies a display label only.
create function flowdesk_private.display_label(metadata jsonb, email text)
returns text language sql immutable set search_path = '' as $$
  select left(coalesce(nullif(btrim(metadata->>'display_name'), ''),
                       nullif(btrim(metadata->>'full_name'), ''),
                       nullif(btrim(split_part(email, '@', 1)), ''), 'Member'), 120)
$$;

create function flowdesk_private.create_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, display_name)
  values (new.id, flowdesk_private.display_label(new.raw_user_meta_data, new.email));
  return new;
end
$$;

create trigger create_flowdesk_profile after insert on auth.users
for each row execute function flowdesk_private.create_profile();

insert into public.profiles(id, display_name)
select id, flowdesk_private.display_label(raw_user_meta_data, email) from auth.users
on conflict (id) do nothing;

alter table public.profiles enable row level security;
alter table public.requests enable row level security;
alter table public.reviews enable row level security;

-- This narrow lookup breaks the cycle between request and review read policies.
create function flowdesk_private.reviewed_by_me(request_key uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.reviews where request_id = request_key and reviewer_id = (select auth.uid()))
$$;

create policy read_my_profile on public.profiles for select to authenticated
using (id = (select auth.uid()));

create policy read_visible_requests on public.requests for select to authenticated
using (
  exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'Creator')
    and created_by = (select auth.uid())
  or exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'Reviewer')
    and (status = 'Submitted' or flowdesk_private.reviewed_by_me(id))
);

create policy read_visible_reviews on public.reviews for select to authenticated
using (exists (select 1 from public.requests r where r.id = request_id
              and (r.created_by = (select auth.uid()) or reviewer_id = (select auth.uid()))));

revoke all on table public.profiles, public.requests, public.reviews from public, anon, authenticated;
grant select on public.profiles, public.requests, public.reviews to authenticated;
revoke all on all functions in schema flowdesk_private from public, anon, authenticated;
grant execute on function flowdesk_private.reviewed_by_me(uuid) to authenticated;

create function public.save_draft(p_id uuid, p_title text, p_description text, p_category text, p_priority text)
returns public.requests language plpgsql security definer set search_path = '' as $$
declare
  actor public.profiles;
  result public.requests;
begin
  if auth.uid() is null then raise sqlstate 'PT401' using message = 'Authentication required.'; end if;
  select * into actor from public.profiles where id = auth.uid() for share;
  if actor.role is distinct from 'Creator' then
    raise sqlstate 'PT403' using message = 'Only creators can save drafts.';
  end if;
  p_title := regexp_replace(p_title, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  p_description := regexp_replace(p_description, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  if p_title is null or char_length(p_title) not between 3 and 120
    or p_description is null or char_length(p_description) not between 10 and 2000
    or p_category is null or p_category not in ('IT Equipment', 'Software', 'Finance', 'Operations', 'Other')
    or p_priority is null or p_priority not in ('Low', 'Medium', 'High') then
    raise sqlstate 'PT422' using message = 'Invalid request fields.';
  end if;
  if p_id is null then
    insert into public.requests(created_by, creator_name, title, description, category, priority)
      values(actor.id, actor.display_name, p_title, p_description, p_category, p_priority)
      returning * into result;
  else
    select * into result from public.requests where id = p_id and created_by = actor.id for update;
    if not found then raise sqlstate 'PT404' using message = 'Request not found.'; end if;
    if result.status <> 'Draft' then raise sqlstate 'PT409' using message = 'Only drafts can be edited.'; end if;
    update public.requests set title = p_title, description = p_description, category = p_category,
      priority = p_priority, updated_at = clock_timestamp() where id = p_id returning * into result;
  end if;
  return result;
end
$$;

create function public.transition_request(p_id uuid, p_action text, p_comment text default null)
returns public.requests language plpgsql security definer set search_path = '' as $$
declare
  actor public.profiles;
  result public.requests;
  next_status text;
begin
  if auth.uid() is null then raise sqlstate 'PT401' using message = 'Authentication required.'; end if;
  select * into actor from public.profiles where id = auth.uid() for share;
  if p_action is null or p_action not in ('submit', 'cancel', 'approve', 'reject')
    or char_length(p_comment) > 2000 or (p_comment is not null and p_action in ('submit', 'cancel')) then
    raise sqlstate 'PT422' using message = 'Invalid workflow action or comment.';
  end if;
  if (p_action in ('submit', 'cancel') and actor.role is distinct from 'Creator')
    or (p_action in ('approve', 'reject') and actor.role is distinct from 'Reviewer') then
    raise sqlstate 'PT403' using message = 'Your role cannot perform this action.';
  end if;

  -- Check visibility before locking. An overlapping decision still gets a stale-state
  -- response if the row was visible when this operation started.
  if not exists (select 1 from public.requests r where r.id = p_id and
    ((actor.role = 'Creator' and r.created_by = actor.id) or
     (actor.role = 'Reviewer' and (r.status = 'Submitted' or flowdesk_private.reviewed_by_me(r.id))))) then
    raise sqlstate 'PT404' using message = 'Request not found.';
  end if;
  select * into result from public.requests where id = p_id for update;
  if not found then raise sqlstate 'PT404' using message = 'Request not found.'; end if;
  next_status := case
    when p_action = 'submit' and result.status = 'Draft' then 'Submitted'
    when p_action = 'cancel' and result.status in ('Draft', 'Submitted') then 'Cancelled'
    when p_action = 'approve' and result.status = 'Submitted' then 'Approved'
    when p_action = 'reject' and result.status = 'Submitted' then 'Rejected'
  end;
  if next_status is null then
    raise sqlstate 'PT409' using message = 'This action is unavailable in the current request status.';
  end if;
  update public.requests set status = next_status, updated_at = clock_timestamp(),
    submitted_at = case when next_status = 'Submitted' then clock_timestamp() else submitted_at end
    where id = p_id returning * into result;
  if next_status in ('Approved', 'Rejected') then
    insert into public.reviews(request_id, reviewer_id, decision, comment, created_at)
      values (p_id, actor.id, next_status, nullif(btrim(p_comment), ''), result.updated_at);
  end if;
  return result;
end
$$;

revoke all on function public.save_draft(uuid,text,text,text,text),
  public.transition_request(uuid,text,text) from public, anon, authenticated;
grant execute on function public.save_draft(uuid,text,text,text,text),
  public.transition_request(uuid,text,text) to authenticated;

-- Keep one counter per Creator. The UPSERT locks competing claims for the same account.
create table flowdesk_private.extraction_usage (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  hour_number bigint not null,
  calls integer not null check (calls between 1 and 10)
);
alter table flowdesk_private.extraction_usage enable row level security;
revoke all on flowdesk_private.extraction_usage from public, anon, authenticated;

create function public.claim_extraction()
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  current_hour bigint;
begin
  if actor is null then raise sqlstate 'PT401' using message = 'Authentication required.'; end if;
  perform 1 from public.profiles where id = actor and role = 'Creator' for share;
  if not found then raise sqlstate 'PT403' using message = 'Only creators can extract requests.'; end if;
  current_hour := floor(extract(epoch from clock_timestamp()) / 3600);
  insert into flowdesk_private.extraction_usage as usage(user_id, hour_number, calls)
    values (actor, current_hour, 1)
    on conflict (user_id) do update
      set hour_number = greatest(excluded.hour_number, usage.hour_number),
          calls = case when excluded.hour_number > usage.hour_number then 1 else usage.calls + 1 end
      where excluded.hour_number > usage.hour_number or usage.calls < 10;
  return found;
end
$$;
revoke all on function public.claim_extraction() from public, anon, authenticated;
grant execute on function public.claim_extraction() to authenticated;
commit;
