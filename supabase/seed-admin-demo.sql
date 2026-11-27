-- Intentionally synthetic, isolated and labeled. No real identities or login accounts.
-- Re-running refreshes only this demo document; it never edits real activity.
with clock as (select (date_trunc('day', now() at time zone 'UTC') at time zone 'UTC')-interval '1 day' as today),
p as (
  select 'demo-user-'||n as id, 'participant-'||lpad(n::text,2,'0')||'@example.invalid' as email,
    'Demo participant' as first_name, lpad(n::text,2,'0') as last_name, false as is_admin,
    today-interval '13 days'+(n%10)*interval '1 day' as created_at, n
  from generate_series(1,48) n cross join clock
), source as (
  select c.*, i.url, row_number() over(order by c.id)::integer as n
  from public.captions c join public.images i on i.id=c.image_id
  where c.id::text like '20000000-0000-4000-8000-%'
  order by c.id limit 24
), c as (
  select 'demo-caption-'||n as id, content, 'demo-image-'||image_id as image_id,
    case when n%3=0 then null else 'Simulated AI draft' end as model,
    'demo-user-'||(n%48+1) as created_by, today-interval '13 days' as created_datetime_utc,
    false as is_hidden, 0 as moderation_revision, null::timestamptz as moderation_reviewed_at, n
  from source cross join clock
), i as (
  select distinct 'demo-image-'||image_id as id,url,null::text as created_by, false as is_archived
  from source
), v as (
  select 'demo-vote-'||p.n||'-'||c.n as id,c.id as caption_id,p.id as user_id,
    case when (p.n*17+c.n*13)%100 < case when c.n<=4 then 85 when c.n<=8 then 65 when c.n<=12 then 45 else 15 end then -1 else 1 end as vote_value,
    today-interval '13 days'+greatest(p.n%10,(p.n*7+c.n*3)%14)*interval '1 day'
      +((p.n*3+c.n)%20)*interval '1 hour'+((p.n*11+c.n*7)%60)*interval '1 minute' as stamp
  from p cross join c cross join clock where (p.n+c.n)%3<>0
)
insert into public.admin_demo_datasets(id,reference_time,data)
select 'moderation-v1',today+interval '23 hours 59 minutes',jsonb_build_object(
  'profiles',(select jsonb_agg(to_jsonb(p)-'n') from p),
  'images',(select jsonb_agg(to_jsonb(i)) from i),
  'captions',(select jsonb_agg(to_jsonb(c)-'n') from c),
  'votes',(select jsonb_agg((to_jsonb(v)-'stamp')||jsonb_build_object('created_datetime_utc',stamp,'modified_datetime_utc',stamp)) from v),
  'events','[]'::jsonb)
from clock
on conflict(id) do update set reference_time=excluded.reference_time,data=excluded.data;
