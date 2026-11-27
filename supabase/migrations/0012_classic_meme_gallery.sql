-- Replace stock-photo demo content without relabeling old AI output or losing votes.
-- Apply before the application release. Safe to rerun; user uploads are untouched.
begin;

alter table public.images add column if not exists is_archived boolean not null default false;
comment on column public.images.is_archived is
  'Hidden from consumer browsing and generation; retained for admin/history references.';

-- Match both the original ID and URL, and never retire an owned upload.
update public.images i set is_archived = true
from generate_series(1, 12) n
where i.id = ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
  and i.url = 'https://picsum.photos/seed/caption-lab-' || lpad(n::text, 2, '0') || '/800/600'
  and i.created_by is null;

-- Public template sources: https://api.imgflip.com/get_memes (checked 2026-11-26).
-- These are hand-written starter captions, not model output: model stays NULL.
create temporary table classic_meme_seed (
  n integer primary key, name text, url text, captions text[]
) on commit drop;
insert into classic_meme_seed values
  (201, 'Drake Hotline Bling', 'https://i.imgflip.com/30b1gx.jpg', array[
    'Reading the syllabus? No. Asking the group chat what is due? Absolutely.',
    'Eight hours of sleep: pass. Eight hours picking a playlist to study to: yes.']),
  (202, 'Two Buttons', 'https://i.imgflip.com/1g8my4.jpg', array[
    'My two options: start the assignment or reorganize my entire desk first.',
    'Save money or order delivery because cooking would interrupt my procrastination.']),
  (203, 'Distracted Boyfriend', 'https://i.imgflip.com/1ur9b0.jpg', array[
    'Me, my unfinished project, and a brand-new side project with absolutely no deadline.',
    'My carefully planned budget watching me discover free shipping over $50.']),
  (204, 'This Is Fine', 'https://i.imgflip.com/wxica.jpg', array[
    'The deadline is midnight. It is 11:58. I have chosen a font.',
    'When the demo works locally and the professor opens the deployed link.']),
  (205, 'Woman Yelling At Cat', 'https://i.imgflip.com/345v97.jpg', array[
    'The group chat: Who changed the slides? Me: I only fixed one tiny thing.',
    'My alarm explaining that snooze was never meant to be a lifestyle.']),
  (206, 'Disaster Girl', 'https://i.imgflip.com/23ls.jpg', array[
    'Me after replying all with: Can we cancel this meeting?',
    'When deleting one unused file reveals how load-bearing it actually was.']),
  (207, 'Mocking SpongeBob', 'https://i.imgflip.com/1otk96.jpg', array[
    'iT sHoUlD oNlY tAkE fIvE mInUtEs — me, three hours ago.',
    'jUsT gEt Up EaRlIeR — my brain, which negotiated six snoozes this morning.']),
  (208, 'Squidward Window', 'https://i.imgflip.com/145qvv.jpg', array[
    'Watching everyone finish finals while my last exam is next Thursday.',
    'Me on a video call watching my friends enjoy the first sunny day of the year.']),
  (209, 'One Does Not Simply', 'https://i.imgflip.com/1bij.jpg', array[
    'One does not simply open one browser tab to research an assignment.',
    'One does not simply leave the group project without becoming tech support forever.']),
  (210, 'Expanding Brain', 'https://i.imgflip.com/1jwhww.jpg', array[
    'Write a to-do list. Color-code it. Build an app for it. Forget to do the tasks.',
    'Study the notes. Watch a tutorial. Watch a study vlog. Become a study-vlog expert.']),
  (211, 'Change My Mind', 'https://i.imgflip.com/24y43o.jpg', array[
    'A group project is just a single-player game with notifications. Change my mind.',
    'Opening the assignment counts as starting it. Change my mind.']),
  (212, 'Waiting Skeleton', 'https://i.imgflip.com/2fm6x.jpg', array[
    'Waiting for everyone to respond to the availability poll.',
    'Me waiting for the professor to upload the slides they said were already online.']);

insert into public.images (id, url)
select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, url
from classic_meme_seed
on conflict (id) do nothing;

insert into public.captions (id, image_id, content)
select ('20000000-0000-4000-8000-' || lpad((s.n * 10 + c.ordinality)::text, 12, '0'))::uuid,
  i.id, c.content
from classic_meme_seed s
join public.images i on i.id = ('00000000-0000-4000-8000-' || lpad(s.n::text, 12, '0'))::uuid
  and i.url = s.url and i.created_by is null
cross join lateral unnest(s.captions) with ordinality c(content, ordinality)
on conflict (id) do nothing;

notify pgrst, 'reload schema';
commit;
