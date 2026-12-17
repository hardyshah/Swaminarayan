-- My bhajans: members record, upload or link bhajans into their own private space (audio.html).
-- Run AFTER schema.sql, in the Supabase dashboard: SQL Editor -> New query -> paste -> Run. Safe to run again.
--
-- Privacy: every item starts 'private'. Only its owner can read it (or its file) until the owner picks
--   'people'  (members whose sign-in email is in shared_with), 'members' (every verified member) or
--   'public'  (everyone; waits in status 'review' for a moderator while settings.bhajans.reviewPublic is on).
-- Admins and moderators can NOT read private items. They see items shared with all members or everyone,
-- and items shared with named people only after members have reported them.
-- Safety the database enforces (the browser checks more before sending, see site/collab/mybhajans.js):
--   files: own folder only, audio/video MIME allow-list, 50 MB cap (bucket), no overwrite;
--   links: https, allow-listed sites, no user:password, port, IP address, punycode or shorteners;
--   spam:  per-hour / per-day / item / storage quotas, text limits, no links in notes;
--   reports: 3 different members reporting an item hides it until a moderator checks it.

-- ---------------------------------------------------------------- table
create table if not exists public.bhajans (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  owner_name  text,
  kind        text not null check (kind in ('recording','file','link')),
  media       text not null default 'audio' check (media in ('audio','video')),
  title       text not null,
  singer      text,
  notes       text,
  file_path   text unique,
  file_name   text,
  file_type   text,
  file_size   bigint,
  duration    int,
  sha256      text,
  url         text,
  embed       text,
  host        text,
  visibility  text not null default 'private' check (visibility in ('private','people','members','public')),
  shared_with text[] not null default '{}',
  status      text not null default 'ok' check (status in ('ok','review','hidden')),
  reports     int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
-- sing along: which bhajan's music it was sung over, and the sur/raag/taal analysis made while recording
alter table public.bhajans add column if not exists along_id uuid references public.bhajans(id) on delete set null;
alter table public.bhajans add column if not exists analysis jsonb;
create index if not exists bhajans_user_idx on public.bhajans (user_id, created_at desc);
create index if not exists bhajans_shared_idx on public.bhajans (visibility, status) where visibility <> 'private';

create table if not exists public.bhajan_reports (
  bhajan_id  uuid not null references public.bhajans(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reason     text,
  created_at timestamptz not null default now(),
  primary key (bhajan_id, user_id)
);

-- ---------------------------------------------------------------- settings (Admin can change the 'bhajans' row)
create or replace function public.bhajan_setting(k text, fallback jsonb) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select value -> k from settings where key = 'bhajans'), fallback);
$$;
create or replace function public.bhajan_hosts() returns text[] language sql stable security definer set search_path = public as $$
  select case when jsonb_typeof(bhajan_setting('linkHosts', 'null'::jsonb)) = 'array'
    then array(select lower(trim(jsonb_array_elements_text(bhajan_setting('linkHosts', 'null'::jsonb)))))
    else array['youtube.com','youtu.be','youtube-nocookie.com','vimeo.com','soundcloud.com','spotify.com','music.apple.com','archive.org',
               'swaminarayan.faith','swaminarayan.info','vadtalmandir.org','sksst.org','bhujmandir.org','hardyshah.github.io'] end;
$$;
create or replace function public.bhajan_link_ok(u text) returns boolean language plpgsql stable security definer set search_path = public as $$
declare h text; m text[];
begin
  if u is null or length(u) > 500 or u ~ '[[:space:]<>"''`\\]' then return false; end if;
  m := regexp_match(u, '^https://([^/?#]+)(.*)$', 'i');
  if m is null then return false; end if;
  h := lower(m[1]);
  if h ~ '[@:]' then return false; end if;                         -- user:password@ or :port
  if h ~ '^[0-9.]+$' or h like '[%' then return false; end if;     -- bare IP address
  if h ~ '(^|\.)xn--' then return false; end if;                   -- look-alike (punycode) names
  if lower(m[2]) ~ '\.(exe|dll|bat|cmd|scr|msi|jar|js|vbs|ps1|sh|apk|dmg|pkg|iso|zip|rar|7z|html?|svg|php)([?#]|$)' then return false; end if;
  if lower(m[2]) ~ '(log-?in|sign-?in|verify|password|wallet|kyc|lottery|prize|free-?recharge)' then return false; end if;
  if lower(m[2]) ~ '[?&](url|redirect|redir|next|goto|continue|dest|target)=' then return false; end if;
  return exists (select 1 from unnest(bhajan_hosts()) d where h = d or h like '%.' || d);
end $$;

-- who may read an item: the database's version of SPB.visible()
-- moderators see what is shared with all members or everyone, and items shared with named people only once reported
create or replace function public.bhajan_staff_can(b public.bhajans) returns boolean language sql stable security definer set search_path = public as $$
  select is_staff() and (b.visibility in ('members','public') or (b.visibility = 'people' and b.status <> 'ok'));
$$;
create or replace function public.bhajan_visible(b public.bhajans) returns boolean language sql stable security definer set search_path = public as $$
  select b.user_id = auth.uid()
    or bhajan_staff_can(b)
    or (b.status = 'ok' and (
          b.visibility = 'public'
       or (b.visibility = 'members' and is_active())
       or (b.visibility = 'people' and is_active()
           and lower(coalesce((select email from auth.users where id = auth.uid()), '')) = any (b.shared_with))));
$$;

-- ---------------------------------------------------------------- guard trigger
create or replace function public.bhajans_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare staff boolean := is_staff(); n int; used bigint; st text;
  per_hour int := bhajan_setting('perHour', '10')::int;
  per_day  int := bhajan_setting('perDay', '40')::int;
  max_items int := bhajan_setting('maxItems', '200')::int;
  quota bigint := bhajan_setting('quotaMB', '500')::bigint * 1048576;
  max_bytes bigint := bhajan_setting('maxMB', '50')::bigint * 1048576;
  review boolean := bhajan_setting('reviewPublic', 'true')::boolean;
begin
  if tg_op = 'UPDATE' and pg_trigger_depth() > 1 then return new; end if;  -- the report counter below
  if not coalesce(bhajan_setting('enabled', 'true')::boolean, true) and not staff then raise exception 'Adding bhajans is switched off by the admin for now.'; end if;
  if tg_op = 'INSERT' then
    if not is_active() then raise exception 'Please verify your account before adding bhajans.'; end if;
    new.user_id := auth.uid(); new.reports := 0; new.created_at := now();
    new.owner_name := (select coalesce(nullif(name, ''), split_part(email, '@', 1)) from profiles where id = auth.uid());
    select count(*) filter (where created_at > now() - interval '1 hour') into n from bhajans where user_id = auth.uid();
    if n >= per_hour then raise exception 'You have added % items in the last hour. Please try again a little later.', per_hour; end if;
    select count(*) into n from bhajans where user_id = auth.uid() and created_at > now() - interval '1 day';
    if n >= per_day then raise exception 'You have added % items today. Please try again tomorrow.', per_day; end if;
    select count(*), coalesce(sum(file_size), 0) into n, used from bhajans where user_id = auth.uid();
    if n >= max_items then raise exception 'Your space holds % items. Please delete some first.', max_items; end if;
    if new.kind = 'link' then
      if not bhajan_link_ok(new.url) then raise exception 'This link is not allowed. Only https links from the safe list can be added.'; end if;
      new.file_path := null; new.file_name := null; new.file_type := null; new.file_size := null; new.sha256 := null;
      if new.embed is not null and new.embed !~ '^https://(www\.youtube-nocookie\.com/embed/[A-Za-z0-9_?=&/-]+|player\.vimeo\.com/video/[0-9]+\?dnt=1)$' then new.embed := null; end if;
    else
      if new.file_path is null or split_part(new.file_path, '/', 1) <> auth.uid()::text or new.file_path !~ '^[0-9a-f-]+/[0-9a-f-]+\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|weba|webm|mp4|m4v|mov)$' then
        raise exception 'Files must be saved in your own space.'; end if;
      if new.file_type not in ('audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/ogg','audio/flac','audio/webm','video/webm','video/mp4','video/quicktime') then
        raise exception 'Only audio and video files can be added.'; end if;
      if new.file_size is null or new.file_size <= 0 or new.file_size > max_bytes then raise exception 'The file is too large.'; end if;
      if used + new.file_size > quota then raise exception 'Your space is full. Please delete some recordings first.'; end if;
      if new.sha256 is not null and exists (select 1 from bhajans where user_id = auth.uid() and sha256 = new.sha256) then raise exception 'This file is already in your space.'; end if;
      new.url := null; new.embed := null; new.host := null;
    end if;
    if new.kind = 'link' and exists (select 1 from bhajans where user_id = auth.uid() and url = new.url) then raise exception 'This link is already in your space.'; end if;
    if new.kind = 'link' then new.analysis := null; new.along_id := null; end if;
    if new.along_id is not null and not exists (select 1 from bhajans b where b.id = new.along_id and bhajan_visible(b)) then new.along_id := null; end if;
    if new.analysis is not null and (jsonb_typeof(new.analysis) <> 'object' or octet_length(new.analysis::text) > 420000) then raise exception 'The sur analysis is too large.'; end if;
  else -- UPDATE
    if old.user_id = auth.uid() then
      -- owners may change only the words and who can see it
      new.id := old.id; new.user_id := old.user_id; new.owner_name := old.owner_name; new.kind := old.kind; new.media := old.media;
      new.file_path := old.file_path; new.file_name := old.file_name; new.file_type := old.file_type; new.file_size := old.file_size;
      new.duration := old.duration; new.sha256 := old.sha256; new.url := old.url; new.embed := old.embed; new.host := old.host;
      new.reports := old.reports; new.created_at := old.created_at; new.along_id := old.along_id; new.analysis := old.analysis;
      if not is_active() then raise exception 'Please verify your account first.'; end if;
      if staff then null;                                  -- staff owners keep the status they set
      elsif old.status = 'hidden' then new.status := 'hidden';
      elsif new.visibility is distinct from old.visibility then new.status := case when new.visibility = 'public' and review then 'review' else 'ok' end;
      elsif old.status = 'review' and old.reports >= bhajan_setting('reportsToHide', '3')::int then new.status := 'review';
      else new.status := old.status; end if;
    elsif bhajan_staff_can(old) then
      -- moderators may only change the status of shared items
      st := new.status; new := old; new.status := st;
    else
      raise exception 'You can only change your own items.';
    end if;
  end if;
  if new.visibility <> 'people' then new.shared_with := '{}'; end if;
  new.shared_with := array(select distinct lower(trim(e)) from unnest(new.shared_with) e where trim(e) ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$');
  if cardinality(new.shared_with) > 20 then raise exception 'You can share with up to 20 people at a time.'; end if;
  if new.visibility = 'people' and cardinality(new.shared_with) = 0 then raise exception 'Please type the email address of at least one person.'; end if;
  if tg_op = 'INSERT' then new.status := case when new.visibility = 'public' and review and not staff then 'review' else 'ok' end; end if;
  new.title := trim(new.title); new.singer := nullif(trim(coalesce(new.singer, '')), ''); new.notes := nullif(trim(coalesce(new.notes, '')), '');
  if new.title = '' or length(new.title) > 120 or length(coalesce(new.singer, '')) > 80 or length(coalesce(new.notes, '')) > 1000 then raise exception 'Please check the name, singer and notes (too long or empty).'; end if;
  if concat_ws(' ', new.title, new.singer, new.notes) ~* '(https?://|www\.)' then raise exception 'Please do not put links in the name or notes.'; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists bhajans_guard on public.bhajans;
create trigger bhajans_guard before insert or update on public.bhajans for each row execute function public.bhajans_guard();

-- reports: 3 different members (setting reportsToHide) hide a shared item until a moderator checks it
create or replace function public.bhajan_reports_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare b public.bhajans;
begin
  new.user_id := auth.uid(); new.created_at := now(); new.reason := left(trim(coalesce(new.reason, '')), 300);
  select * into b from bhajans where id = new.bhajan_id;
  if b.id is null or not is_active() or b.user_id = auth.uid() or not bhajan_visible(b) then raise exception 'Not found.'; end if;
  return new;
end $$;
create or replace function public.bhajan_reports_count() returns trigger language plpgsql security definer set search_path = public as $$
declare n int;
begin
  select count(*) into n from bhajan_reports where bhajan_id = new.bhajan_id;
  -- bhajans_guard lets this nested update through (pg_trigger_depth() > 1)
  update bhajans set reports = n, status = case when status = 'ok' and n >= bhajan_setting('reportsToHide', '3')::int then 'review' else status end where id = new.bhajan_id;
  return null;
end $$;
drop trigger if exists bhajan_reports_guard on public.bhajan_reports;
create trigger bhajan_reports_guard before insert on public.bhajan_reports for each row execute function public.bhajan_reports_guard();
drop trigger if exists bhajan_reports_count on public.bhajan_reports;
create trigger bhajan_reports_count after insert on public.bhajan_reports for each row execute function public.bhajan_reports_count();

-- ---------------------------------------------------------------- row-level security
alter table public.bhajans enable row level security;
alter table public.bhajan_reports enable row level security;
grant select on public.bhajans to anon;
grant select, insert, update, delete on public.bhajans to authenticated;
grant select, insert on public.bhajan_reports to authenticated;

drop policy if exists b_read   on public.bhajans;
drop policy if exists b_insert on public.bhajans;
drop policy if exists b_update on public.bhajans;
drop policy if exists b_delete on public.bhajans;
create policy b_read   on public.bhajans for select to anon, authenticated using (bhajan_visible(bhajans.*));
create policy b_insert on public.bhajans for insert to authenticated with check (user_id = auth.uid() and is_active());
create policy b_update on public.bhajans for update to authenticated
  using (user_id = auth.uid() or bhajan_staff_can(bhajans.*)) with check (true);
create policy b_delete on public.bhajans for delete to authenticated
  using (user_id = auth.uid() or bhajan_staff_can(bhajans.*));

drop policy if exists br_insert on public.bhajan_reports;
drop policy if exists br_read   on public.bhajan_reports;
create policy br_insert on public.bhajan_reports for insert to authenticated with check (user_id = auth.uid());
create policy br_read   on public.bhajan_reports for select to authenticated using (user_id = auth.uid() or is_staff());

-- ---------------------------------------------------------------- file storage: private bucket "bhajans"
-- 50 MB per file (the free plan's cap) and audio/video types only; the bucket refuses anything else.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('bhajans', 'bhajans', false, 52428800,
          array['audio/mpeg','audio/mp4','audio/aac','audio/wav','audio/ogg','audio/flac','audio/webm','video/webm','video/mp4','video/quicktime'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists bf_insert on storage.objects;
drop policy if exists bf_read   on storage.objects;
drop policy if exists bf_delete on storage.objects;
-- members upload only into their own folder (bhajans/<their id>/<item id>.<ext>); no overwriting (no update policy)
create policy bf_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'bhajans' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active()
              and lower(name) ~ '^[0-9a-f-]+/[0-9a-f-]+\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|weba|webm|mp4|m4v|mov)$');
-- a file can be opened by its owner, or by whoever may see its item
create policy bf_read on storage.objects for select to anon, authenticated using (
  bucket_id = 'bhajans' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.bhajans b where b.file_path = name and public.bhajan_visible(b))));
create policy bf_delete on storage.objects for delete to authenticated using (
  bucket_id = 'bhajans' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.bhajans b where b.file_path = name and public.bhajan_staff_can(b))));
-- when an item is deleted, the staff member or owner deletes its file too (the page does this);
-- files left without an item can be listed with:
--   select name from storage.objects o where bucket_id = 'bhajans' and not exists (select 1 from public.bhajans b where b.file_path = o.name);
