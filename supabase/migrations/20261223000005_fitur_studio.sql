-- Fitur studio: tampilan hotspot, koreksi foto, pengaturan tur per lokasi, dan statistik kunjungan.
-- Hanya menambah kolom, tabel, dan aturan yang lebih longgar; data yang ada tidak berubah.
alter table public.hotspots add column style jsonb not null default '{}' check (jsonb_typeof(style) = 'object' and length(style::text) < 4000);
alter table public.scenes add column settings jsonb not null default '{}' check (jsonb_typeof(settings) = 'object' and length(settings::text) < 4000);
alter table public.buildings add column tour jsonb not null default '{}' check (jsonb_typeof(tour) = 'object' and length(tour::text) < 40000);

alter table public.hotspots drop constraint hotspots_type_check, add constraint hotspots_type_check
  check (type in ('info','scene','external_panorama','kuula','model','image','video','audio','link','memory','documentation','text','sticker'));
alter table public.hotspots add constraint hotspots_sticker_check check (type <> 'sticker' or media_url is not null);
-- Tautan boleh berupa alamat email atau nomor telepon.
alter table public.hotspots drop constraint hotspots_target_url_check, add constraint hotspots_target_url_check
  check (target_url ~* '^(https://|assets/)' or (type = 'link' and target_url ~* '^(mailto:|tel:)[^\s<>"]+$'));

create or replace view public.media_usage with (security_invoker = true) as
select m.id as media_id,
  (select count(*) from public.buildings b where b.cover_url = m.url or b.gallery @> jsonb_build_array(jsonb_build_object('url', m.url)) or strpos(b.tour::text, m.url) > 0)
  + (select count(*) from public.scenes s where m.url in (s.panorama_url, s.panorama_sd_url, s.model_url, s.thumbnail_url) or strpos(s.settings::text, m.url) > 0)
  + (select count(*) from public.hotspots h where m.url in (h.media_url, h.target_url) or strpos(h.style::text, m.url) > 0)
  + (select count(*) from public.site_settings t where strpos(t.value::text, m.url) > 0) as used
from public.media_assets m;

-- Jumlah kunjungan per panorama per hari. Tidak menyimpan apa pun tentang pengunjungnya.
create table public.scene_views (
  scene_id uuid not null references public.scenes on delete cascade,
  day date not null default current_date,
  views int not null default 1,
  primary key (scene_id, day)
);
alter table public.scene_views enable row level security;
revoke all on public.scene_views from anon, authenticated;
grant select on public.scene_views to authenticated;
create policy staff_read on public.scene_views for select to authenticated using ((select private.has_role('{editor,admin}')));

create function public.view_scene(p_scene uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.scene_views as v (scene_id)
  select s.id from public.scenes s join public.buildings b on b.id = s.building_id
   where s.id = p_scene and s.status = 'published' and b.status = 'published'
  on conflict (scene_id, day) do update set views = v.views + 1;
$$;
revoke execute on function public.view_scene(uuid) from public;
grant execute on function public.view_scene(uuid) to anon, authenticated;

create view public.scene_view_totals with (security_invoker = true) as
select scene_id, sum(views)::int as total, coalesce(sum(views) filter (where day > current_date - 30), 0)::int as month
from public.scene_views group by scene_id;
revoke all on public.scene_view_totals from anon, authenticated;
grant select on public.scene_view_totals to authenticated;
