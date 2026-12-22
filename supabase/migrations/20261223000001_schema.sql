-- JELAJAH GRESIK: tabel, validasi, RLS, RPC tamu, storage.
create schema if not exists private;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- tabel
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  display_name text,
  role text not null default 'user' check (role in ('user','editor','admin')),
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'building' check (kind in ('building','comment')),
  name text not null check (char_length(name) between 2 and 80),
  icon text not null default 'fa-landmark' check (icon ~ '^fa-[a-z0-9-]+$'),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (kind, name)
);

create table public.buildings (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 160),
  description text not null default '',
  category_id uuid references public.categories on delete set null,
  address text,
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  coord_source text,
  coord_verified boolean not null default false,
  year_built int check (year_built between 1000 and 2100),
  facts jsonb not null default '[]' check (jsonb_typeof(facts) = 'array'),
  gallery jsonb not null default '[]' check (jsonb_typeof(gallery) = 'array'),
  cover_url text check (cover_url ~* '^(https://|assets/)'),
  featured boolean not null default false,
  is_sample boolean not null default false,
  legacy jsonb,
  sort_order int not null default 0,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((latitude is null) = (longitude is null)),
  check (not coord_verified or latitude is not null)
);

create table public.scenes (
  id uuid primary key default gen_random_uuid(),
  building_id uuid not null references public.buildings on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 2 and 160),
  description text not null default '',
  provider text not null default 'local_pannellum' check (provider in ('local_pannellum','kuula','model_3d')),
  panorama_url text check (panorama_url ~* '^(https://|assets/)'),
  panorama_sd_url text check (panorama_sd_url ~* '^(https://|assets/)'),
  kuula_url text check (kuula_url ~ '^https://kuula\.co/share/(collection/[A-Za-z0-9]+|[A-Za-z0-9]+(/collection/[A-Za-z0-9]+)?)(\?[A-Za-z0-9_=&.%-]*)?$'
                        and kuula_url !~ '/share/collection/?(\?|$)'),
  model_url text check (model_url ~* '^(https://|assets/)'),
  thumbnail_url text check (thumbnail_url ~* '^(https://|assets/)'),
  initial_pitch real not null default 0 check (initial_pitch between -90 and 90),
  initial_yaw real not null default 0 check (initial_yaw between -180 and 180),
  initial_hfov real not null default 100 check (initial_hfov between 30 and 120),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  altitude_m real,
  heading real check (heading between -360 and 360),
  is_sample boolean not null default false,
  sort_order int not null default 0,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (building_id, slug),
  check (case provider when 'local_pannellum' then panorama_url when 'kuula' then kuula_url else model_url end is not null)
);

create table public.hotspots (
  id uuid primary key default gen_random_uuid(),
  scene_id uuid not null references public.scenes on delete cascade,
  type text not null check (type in ('info','scene','external_panorama','kuula','model','image','video','audio','link','memory','documentation')),
  title text not null check (char_length(title) between 1 and 160),
  description text not null default '' check (char_length(description) <= 5000),
  pitch real not null check (pitch between -90 and 90),
  yaw real not null check (yaw between -180 and 180),
  target_scene_id uuid references public.scenes on delete cascade,
  target_building_id uuid references public.buildings on delete cascade,
  target_url text check (target_url ~* '^(https://|assets/)'),
  media_url text check (media_url ~* '^(https://|assets/)'),
  icon text check (icon ~ '^fa-[a-z0-9-]+$'),
  transition text not null default 'zoom' check (transition in ('zoom','fade','none')),
  sort_order int not null default 0,
  status text not null default 'published' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (type <> 'scene' or target_scene_id is not null or target_building_id is not null),
  check (type not in ('external_panorama','link','kuula','model') or target_url is not null),
  check (type not in ('image','video','audio') or media_url is not null),
  check (type <> 'kuula' or target_url ~ '^https://kuula\.co/share/[A-Za-z0-9]')
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  building_id uuid not null references public.buildings on delete cascade,
  scene_id uuid not null references public.scenes on delete cascade,
  hotspot_id uuid references public.hotspots on delete set null,
  category_id uuid references public.categories on delete set null,
  nickname text not null check (char_length(nickname) between 2 and 40),
  title text not null check (char_length(title) between 3 and 100),
  content text not null check (char_length(content) between 5 and 1500),
  pitch real not null check (pitch between -90 and 90),
  yaw real not null check (yaw between -180 and 180),
  photo_path text unique,
  report_count int not null default 0,
  moderation_status text not null default 'pending' check (moderation_status in ('pending','approved','rejected')),
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  building_id uuid not null references public.buildings on delete cascade,
  user_id uuid references auth.users on delete set null,
  nickname text not null check (char_length(nickname) between 2 and 40),
  rating smallint not null check (rating between 1 and 5),
  review_title text check (char_length(review_title) <= 100),
  review_content text check (char_length(review_content) <= 1500),
  moderation_status text not null default 'pending' check (moderation_status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('photo','panorama','video','audio','model','logo','document')),
  title text not null,
  path text not null unique,
  url text not null check (url ~* '^https://'),
  mime text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  uploaded_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.site_settings (
  key text primary key check (key ~ '^[a-z_]+$'),
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  actor_email text,
  action text not null,
  table_name text not null,
  record_id text,
  summary text,
  created_at timestamptz not null default now()
);

-- Jejak pengiriman tamu untuk pembatasan spam; tidak pernah terbuka lewat API.
create table private.submissions (
  id bigint generated always as identity primary key,
  kind text not null,
  target_id uuid,
  ip_hash text not null,
  visitor_hash text not null,
  created_at timestamptz not null default now()
);
create index on private.submissions (kind, ip_hash, created_at);
create index on private.submissions (kind, target_id, visitor_hash);
create table private.secrets (name text primary key, value text not null);
insert into private.secrets values ('salt', encode(extensions.gen_random_bytes(32), 'hex'));

create index on public.buildings (category_id);
create index on public.buildings (status, sort_order);
create index on public.scenes (building_id, sort_order);
create index on public.hotspots (scene_id, sort_order);
create index on public.hotspots (target_scene_id);
create index on public.hotspots (target_building_id);
create index on public.comments (scene_id, moderation_status);
create index on public.comments (building_id);
create index on public.comments (category_id);
create index on public.comments (hotspot_id);
create index on public.comments (moderation_status, created_at desc);
create index on public.ratings (building_id, moderation_status, created_at desc);
create index on public.ratings (user_id);
create index on public.media_assets (uploaded_by);
create index on public.audit_logs (created_at desc);

-- ---------------------------------------------------------------- peran
create function private.has_role(roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = any(roles));
$$;

create function private.on_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Peran tidak pernah dibaca dari metadata pendaftaran, karena itu diisi oleh pengguna.
  insert into public.profiles (id, email, display_name)
  values (new.id, coalesce(new.email, ''), left(new.raw_user_meta_data->>'full_name', 80));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.on_new_user();

create function private.keep_one_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin') then
    perform pg_advisory_xact_lock(hashtext('jelajah_admin'));
    if not exists (select 1 from public.profiles where role = 'admin' and id <> old.id) then
      raise exception 'Harus ada minimal satu admin.' using errcode = 'P0001';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger keep_one_admin before update of role or delete on public.profiles for each row execute function private.keep_one_admin();

-- ---------------------------------------------------------------- trigger umum
create function private.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger touch before update on public.buildings for each row execute function private.touch();
create trigger touch before update on public.scenes for each row execute function private.touch();
create trigger touch before update on public.hotspots for each row execute function private.touch();
create trigger touch before update on public.site_settings for each row execute function private.touch();

create function private.hotspot_target() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.target_scene_id is not null then
    select building_id into new.target_building_id from public.scenes where id = new.target_scene_id;
  end if;
  return new;
end $$;
create trigger hotspot_target before insert or update on public.hotspots for each row execute function private.hotspot_target();

create function private.comment_moderated() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.moderation_status = 'approved' and old.moderation_status <> 'approved' then new.published_at = now(); end if;
  return new;
end $$;
create trigger comment_moderated before update of moderation_status on public.comments for each row execute function private.comment_moderated();

create function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(coalesce(new, old));
begin
  if auth.uid() is null then return null; end if;
  insert into public.audit_logs (actor_id, actor_email, action, table_name, record_id, summary)
  values (auth.uid(), (select email from public.profiles where id = auth.uid()), lower(tg_op), tg_table_name,
          coalesce(r->>'id', r->>'key'),
          left(concat_ws(' · ', coalesce(r->>'name', r->>'title', r->>'review_title', r->>'email', r->>'key'),
                         r->>'status', r->>'moderation_status', r->>'role'), 300));
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['profiles','categories','buildings','scenes','hotspots','comments','ratings','media_assets','site_settings'] loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.audit()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- RLS
do $$ declare t text; begin
  foreach t in array array['profiles','categories','buildings','scenes','hotspots','comments','ratings','media_assets','site_settings','audit_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
alter table private.submissions enable row level security;
alter table private.secrets enable row level security;

grant select on public.categories, public.buildings, public.scenes, public.hotspots, public.comments, public.ratings, public.site_settings to anon, authenticated;
grant select on public.profiles, public.media_assets, public.audit_logs to authenticated;
grant insert, update, delete on public.categories, public.buildings, public.scenes, public.hotspots, public.media_assets, public.site_settings to authenticated;
grant delete on public.comments, public.ratings to authenticated;
grant update (moderation_status, category_id, report_count) on public.comments to authenticated;
grant update (moderation_status) on public.ratings to authenticated;
grant update (role, display_name) on public.profiles to authenticated;

revoke all on schema private from public;
grant usage on schema private to anon, authenticated;
revoke execute on all functions in schema private from public;
grant execute on function private.has_role(text[]) to anon, authenticated;

create policy read_all on public.categories for select using (true);
create policy read_all on public.site_settings for select using (true);

create policy read_public on public.buildings for select using (status = 'published' or (select private.has_role('{editor,admin}')));
create policy read_public on public.scenes for select using (
  (status = 'published' and exists (select 1 from public.buildings b where b.id = building_id and b.status = 'published'))
  or (select private.has_role('{editor,admin}')));
create policy read_public on public.hotspots for select using (
  (status = 'published' and exists (select 1 from public.scenes s where s.id = scene_id and s.status = 'published'))
  or (select private.has_role('{editor,admin}')));
create policy read_public on public.comments for select using (
  (moderation_status = 'approved' and exists (select 1 from public.scenes s where s.id = scene_id and s.status = 'published'))
  or (select private.has_role('{editor,admin}')));
create policy read_public on public.ratings for select using (
  (moderation_status = 'approved' and exists (select 1 from public.buildings b where b.id = building_id and b.status = 'published'))
  or (select private.has_role('{editor,admin}')));

do $$ declare t text; begin
  foreach t in array array['categories','buildings','scenes','hotspots','media_assets'] loop
    execute format($p$create policy staff_insert on public.%I for insert to authenticated with check ((select private.has_role('{editor,admin}')))$p$, t);
  end loop;
  foreach t in array array['categories','buildings','scenes','hotspots','media_assets','comments','ratings'] loop
    execute format($p$create policy staff_update on public.%I for update to authenticated using ((select private.has_role('{editor,admin}'))) with check ((select private.has_role('{editor,admin}')))$p$, t);
    execute format($p$create policy staff_delete on public.%I for delete to authenticated using ((select private.has_role('{editor,admin}')))$p$, t);
  end loop;
end $$;
create policy staff_read on public.media_assets for select to authenticated using ((select private.has_role('{editor,admin}')));

create policy admin_insert on public.site_settings for insert to authenticated with check ((select private.has_role('{admin}')));
create policy admin_update on public.site_settings for update to authenticated using ((select private.has_role('{admin}'))) with check ((select private.has_role('{admin}')));
create policy admin_delete on public.site_settings for delete to authenticated using ((select private.has_role('{admin}')));
create policy admin_read on public.audit_logs for select to authenticated using ((select private.has_role('{admin}')));
create policy self_or_admin_read on public.profiles for select to authenticated using (id = (select auth.uid()) or (select private.has_role('{admin}')));
create policy admin_update on public.profiles for update to authenticated using ((select private.has_role('{admin}'))) with check ((select private.has_role('{admin}')));

-- ---------------------------------------------------------------- statistik (mengikuti RLS pemanggil)
create view public.building_stats with (security_invoker = true) as
select b.id as building_id,
  (select count(*) from public.scenes s where s.building_id = b.id and s.status = 'published')::int as scene_count,
  (select count(*) from public.comments c where c.building_id = b.id and c.moderation_status = 'approved')::int as comment_count,
  r.n::int as rating_count, r.avg as rating_avg, r.dist as rating_dist
from public.buildings b
cross join lateral (
  select count(*) n, round(avg(rating), 2) avg,
    array[count(*) filter (where rating = 1), count(*) filter (where rating = 2), count(*) filter (where rating = 3),
          count(*) filter (where rating = 4), count(*) filter (where rating = 5)]::int[] dist
  from public.ratings where building_id = b.id and moderation_status = 'approved') r;
revoke all on public.building_stats from anon, authenticated;
grant select on public.building_stats to anon, authenticated;

create view public.media_usage with (security_invoker = true) as
select m.id as media_id,
  (select count(*) from public.buildings b where b.cover_url = m.url or b.gallery @> jsonb_build_array(jsonb_build_object('url', m.url)))
  + (select count(*) from public.scenes s where m.url in (s.panorama_url, s.panorama_sd_url, s.model_url, s.thumbnail_url))
  + (select count(*) from public.hotspots h where m.url in (h.media_url, h.target_url))
  + (select count(*) from public.site_settings t where strpos(t.value::text, m.url) > 0) as used
from public.media_assets m;
revoke all on public.media_usage from anon, authenticated;
grant select on public.media_usage to authenticated;

-- ---------------------------------------------------------------- pengiriman tamu
create function private.guard(p_kind text, p_target uuid, p_visitor text, p_hour int, p_day int, p_once boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
  -- cf-connecting-ip diisi Cloudflare di depan Supabase, jadi tidak bisa dipalsukan pengirim.
  ip text := coalesce(h->>'cf-connecting-ip', nullif(trim(split_part(h->>'x-forwarded-for', ',', -1)), ''), 'unknown');
  salt text := (select value from private.secrets where name = 'salt');
  iph text := encode(extensions.digest(salt || ip, 'sha256'), 'hex');
  vh text := encode(extensions.digest(salt || coalesce(p_visitor, ''), 'sha256'), 'hex');
begin
  if p_visitor is null or p_visitor !~ '^[0-9a-f-]{36}$' then raise exception 'Permintaan tidak valid.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext(p_kind || iph));
  if p_once and exists (select 1 from private.submissions where kind = p_kind and target_id = p_target and visitor_hash = vh) then
    raise exception 'Anda sudah mengirim untuk item ini.' using errcode = 'P0001';
  end if;
  if (select count(*) from private.submissions where kind = p_kind and ip_hash = iph and created_at > now() - interval '1 hour') >= p_hour
     or (select count(*) from private.submissions where kind = p_kind and ip_hash = iph and created_at > now() - interval '1 day') >= p_day then
    raise exception 'Terlalu banyak kiriman. Coba lagi nanti.' using errcode = 'P0001';
  end if;
  insert into private.submissions (kind, target_id, ip_hash, visitor_hash) values (p_kind, p_target, iph, vh);
end $$;

create function private.clean(t text) returns text language sql immutable set search_path = '' as $$
  select trim(regexp_replace(coalesce(t, ''), '[\u0001-\u0008\u000B-\u001F\u007F\u200B-\u200F\u202A-\u202E]', '', 'g'));
$$;

create function public.submit_comment(p_scene uuid, p_pitch real, p_yaw real, p_nickname text, p_title text, p_content text,
  p_category uuid, p_visitor text, p_photo text default null, p_website text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare b uuid;
begin
  if coalesce(p_website, '') <> '' then return; end if; -- honeypot: bot dibuat mengira berhasil
  select s.building_id into b from public.scenes s join public.buildings g on g.id = s.building_id
    where s.id = p_scene and s.status = 'published' and g.status = 'published' and s.provider = 'local_pannellum';
  if b is null then raise exception 'Scene tidak ditemukan.' using errcode = 'P0001'; end if;
  if p_category is not null and not exists (select 1 from public.categories where id = p_category and kind = 'comment') then
    raise exception 'Kategori tidak valid.' using errcode = 'P0001'; end if;
  if (select count(*) from regexp_matches(coalesce(p_content, '') || ' ' || coalesce(p_title, ''), 'https?://|www\.', 'gi')) > 1 then
    raise exception 'Maksimal satu tautan dalam komentar.' using errcode = 'P0001'; end if;
  if p_photo is not null and not exists (select 1 from storage.objects where bucket_id = 'comment-photos' and name = p_photo and created_at > now() - interval '1 hour') then
    raise exception 'Foto tidak ditemukan. Unggah ulang.' using errcode = 'P0001'; end if;
  perform private.guard('comment', p_scene, p_visitor, 5, 15, false);
  insert into public.comments (building_id, scene_id, category_id, nickname, title, content, pitch, yaw, photo_path)
  values (b, p_scene, p_category, private.clean(p_nickname), private.clean(p_title), private.clean(p_content), p_pitch, p_yaw, p_photo);
end $$;

create function public.submit_rating(p_building uuid, p_rating int, p_nickname text, p_title text, p_content text,
  p_visitor text, p_website text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(p_website, '') <> '' then return; end if;
  if not exists (select 1 from public.buildings where id = p_building and status = 'published') then
    raise exception 'Bangunan tidak ditemukan.' using errcode = 'P0001'; end if;
  if coalesce(p_content, '') || coalesce(p_title, '') ~* 'https?://|www\.' then
    raise exception 'Ulasan tidak boleh berisi tautan.' using errcode = 'P0001'; end if;
  perform private.guard('rating', p_building, p_visitor, 8, 15, true);
  insert into public.ratings (building_id, user_id, nickname, rating, review_title, review_content)
  values (p_building, auth.uid(), private.clean(p_nickname), p_rating, nullif(private.clean(p_title), ''), nullif(private.clean(p_content), ''));
end $$;

create function public.report_comment(p_comment uuid, p_visitor text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.comments where id = p_comment and moderation_status = 'approved') then
    raise exception 'Komentar tidak ditemukan.' using errcode = 'P0001'; end if;
  perform private.guard('report', p_comment, p_visitor, 10, 20, true);
  update public.comments set report_count = report_count + 1 where id = p_comment;
end $$;

revoke execute on function private.guard(text,uuid,text,int,int,boolean), private.clean(text) from public, anon, authenticated;
revoke execute on function public.submit_comment(uuid,real,real,text,text,text,uuid,text,text,text), public.submit_rating(uuid,int,text,text,text,text,text), public.report_comment(uuid,text) from public;
grant execute on function public.submit_comment(uuid,real,real,text,text,text,uuid,text,text,text), public.submit_rating(uuid,int,text,text,text,text,text), public.report_comment(uuid,text) to anon, authenticated;

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media', 'media', true, 52428800, array['image/jpeg','image/png','image/webp','video/mp4','video/webm','audio/mpeg','audio/wav','audio/ogg','audio/mp4','model/gltf-binary','application/pdf']),
  ('comment-photos', 'comment-photos', false, 3145728, array['image/jpeg','image/webp']);

-- shortcut: kuota foto tamu bersifat global (60/jam), pindah ke Edge Function + captcha bila ramai.
create function private.guest_photo_ok() returns boolean language sql volatile security definer set search_path = '' as $$
  select count(*) < 60 from storage.objects where bucket_id = 'comment-photos' and created_at > now() - interval '1 hour';
$$;
create function private.photo_approved(p text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.comments where photo_path = p and moderation_status = 'approved');
$$;
revoke execute on function private.guest_photo_ok(), private.photo_approved(text) from public;
grant execute on function private.guest_photo_ok(), private.photo_approved(text) to anon, authenticated;

create policy media_staff_read on storage.objects for select to authenticated using (bucket_id = 'media' and (select private.has_role('{editor,admin}')));
create policy media_staff_insert on storage.objects for insert to authenticated with check (bucket_id = 'media' and (select private.has_role('{editor,admin}')));
create policy media_staff_delete on storage.objects for delete to authenticated using (bucket_id = 'media' and (select private.has_role('{editor,admin}')));
create policy guest_photo_insert on storage.objects for insert to anon, authenticated with check (
  bucket_id = 'comment-photos' and name ~ '^[0-9a-f-]{36}\.(jpg|webp)$' and private.guest_photo_ok());
create policy guest_photo_read on storage.objects for select to anon, authenticated using (
  bucket_id = 'comment-photos' and (private.photo_approved(name) or (select private.has_role('{editor,admin}'))));
create policy guest_photo_delete on storage.objects for delete to authenticated using (bucket_id = 'comment-photos' and (select private.has_role('{editor,admin}')));
