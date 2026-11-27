begin;

alter table public.captions
  add column if not exists is_hidden boolean not null default false,
  add column if not exists moderation_revision integer not null default 0,
  add column if not exists moderation_reviewed_at timestamptz;

create table public.caption_moderation_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  caption_id uuid references public.captions(id) on delete set null,
  caption_content text not null,
  action text not null check (action in ('keep', 'hide', 'restore')),
  note text not null check (length(trim(note)) between 3 and 500),
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  revision integer not null
);
create index caption_moderation_history_idx on public.caption_moderation_events(caption_id, created_at desc);
alter table public.caption_moderation_events enable row level security;
revoke all on public.caption_moderation_events from public, anon, authenticated;
grant select on public.caption_moderation_events to authenticated;
create policy "Admins read moderation history" on public.caption_moderation_events
  for select to authenticated using ((select public.is_admin()));

-- Returns only whether the caller is an admin; anonymous callers have no UID.
grant execute on function public.is_admin() to anon;
create policy "Hidden captions are staff only" on public.captions as restrictive
  for select to anon, authenticated using (not is_hidden or (select public.is_admin()));
create policy "Votes require a visible caption" on public.caption_votes as restrictive
  for all to authenticated
  using (exists (select 1 from public.captions c where c.id = caption_id))
  with check (exists (select 1 from public.captions c where c.id = caption_id));

-- Database-owned identity/time, atomic visibility and history, optimistic locking,
-- and a request UUID make retries safe without exposing an audit INSERT grant.
create function public.moderate_caption(
  p_caption_id uuid, p_action text, p_note text, p_expected_revision integer, p_request_id uuid
) returns integer language plpgsql security definer set search_path = '' as $$
declare c public.captions%rowtype; previous public.caption_moderation_events%rowtype;
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Admins only' using errcode='42501'; end if;
  if p_action is null or p_action not in ('keep','hide','restore') or p_note is null
     or length(trim(p_note)) not between 3 and 500 or p_request_id is null then
    raise exception 'Choose an action and provide a reason of 3 to 500 characters' using errcode='22023';
  end if;
  select * into c from public.captions where id=p_caption_id for update;
  if not found then raise exception 'Caption no longer exists' using errcode='P0002'; end if;
  select * into previous from public.caption_moderation_events where request_id=p_request_id;
  if found then
    if previous.actor_id=auth.uid() and previous.caption_id=p_caption_id
       and previous.action=p_action and previous.note=trim(p_note) then return previous.revision; end if;
    raise exception 'Request ID already used' using errcode='22023';
  end if;
  if p_expected_revision is distinct from c.moderation_revision then
    raise exception 'Another moderator changed this caption. Refresh and review the latest state.' using errcode='P0001';
  end if;
  if (p_action in ('keep','hide') and c.is_hidden) or (p_action='restore' and not c.is_hidden) then
    raise exception 'This action does not match the current visibility. Refresh and try again.' using errcode='22023';
  end if;
  update public.captions set is_hidden=(p_action='hide'),
    moderation_revision=c.moderation_revision+1, moderation_reviewed_at=now() where id=c.id;
  insert into public.caption_moderation_events(request_id,caption_id,caption_content,action,note,actor_id,revision)
    values(p_request_id,c.id,c.content,p_action,trim(p_note),auth.uid(),c.moderation_revision+1);
  return c.moderation_revision+1;
end;
$$;
revoke all on function public.moderate_caption(uuid,text,text,integer,uuid) from public, anon;
grant execute on function public.moderate_caption(uuid,text,text,integer,uuid) to authenticated;

-- Isolated demonstration data: never inserts into Auth, profiles or live votes.
create table public.admin_demo_datasets (
  id text primary key check (id='moderation-v1'),
  is_synthetic boolean not null default true check (is_synthetic),
  reference_time timestamptz not null,
  data jsonb not null
);
comment on table public.admin_demo_datasets is 'Explicitly synthetic walkthrough fixtures, not evidence of actual usage.';
alter table public.admin_demo_datasets enable row level security;
revoke all on public.admin_demo_datasets from public, anon, authenticated;
grant select on public.admin_demo_datasets to authenticated;
create policy "Admins read labeled demo data" on public.admin_demo_datasets
  for select to authenticated using ((select public.is_admin()));
notify pgrst, 'reload schema';
commit;
