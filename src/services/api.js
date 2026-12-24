import { SUPABASE_URL, SUPABASE_KEY } from '../config.js';
import { visitor } from '../lib/store.js';
import { timeline } from '../lib/timeline.js';

export const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const MSG = { 23505: 'Data dengan nama atau slug itu sudah ada.', 23514: 'Isian belum sesuai aturan. Periksa panjang teks, link, dan angka.', 42501: 'Akun ini tidak punya izin untuk tindakan tersebut.', 23503: 'Data terkait tidak ditemukan.', 22001: 'Teks terlalu panjang.' };
/** Buka hasil Supabase atau lempar galat berbahasa Indonesia. */
export async function run(q) {
  const { data, error, count } = await q;
  if (error) {
    console.error(error);
    throw new Error(error.code === 'P0001' ? error.message : MSG[error.code] || (navigator.onLine ? 'Server tidak dapat memproses permintaan. Coba lagi.' : 'Tidak ada koneksi internet.'));
  }
  return count == null ? data : { rows: data, count };
}

let cache;
export const state = { offline: false };
/** Metadata situs. Bila database tidak terjangkau, pakai salinan statis supaya panorama tetap bisa dijelajahi. */
export const catalog = () => cache ||= load();
async function load() {
  const q = t => db.from(t).select('*').abortSignal(AbortSignal.timeout(9000));
  let categories, buildings, scenes, settings, stats;
  try {
    [categories, buildings, scenes, settings, stats] = await Promise.all([run(q('categories').order('sort_order')), run(q('buildings').eq('status', 'published').order('sort_order')),
      run(q('scenes').eq('status', 'published').order('sort_order')), run(q('site_settings')), run(q('building_stats'))]);
  } catch (e) {
    console.warn('Database tidak terjangkau, memakai data statis.', e);
    state.offline = true;
    const s = await (await fetch(new URL('../../assets/data/seed.json', import.meta.url))).json(), pub = a => a.filter(x => x.status === 'published');
    [categories, buildings, scenes, settings, stats] = [s.categories, pub(s.buildings), pub(s.scenes), s.site_settings, []];
    state.hotspots = pub(s.hotspots);
  }
  const st = Object.fromEntries(stats.map(s => [s.building_id, s])), cat = Object.fromEntries(categories.map(c => [c.id, c]));
  const { current, past } = timeline(scenes); // `scenes` sebuah bangunan hanya berisi foto terkini; foto lamanya di `past`
  buildings = buildings.map(b => ({ ...b, category: cat[b.category_id], scenes: current.filter(s => s.building_id === b.id), past: past.filter(s => s.building_id === b.id), cover_url: b.cover_url || scenes.find(s => s.building_id === b.id && s.thumbnail_url)?.thumbnail_url || 'assets/logo/ikon.png', stats: st[b.id] || { comment_count: 0, rating_count: 0, rating_avg: null, rating_dist: [0, 0, 0, 0, 0] } }));
  const open = buildings.filter(b => !b.tour?.unlisted); // tur tidak terdaftar hanya terbuka lewat tautannya
  return { categories, buildings: open, scenes: current.filter(s => open.some(b => b.id === s.building_id)), settings: Object.fromEntries(settings.map(s => [s.key, s.value])), bySlug: s => buildings.find(b => b.slug === s), byId: i => buildings.find(b => b.id === i), sceneById: i => scenes.find(s => s.id === i) };
}

/** Hotspot satu scene, ditambah hotspot dari scene lain di lokasi yang sama yang ditandai tampil di semua foto. */
export const hotspots = async (scene, siblings = [scene]) => {
  const rows = state.offline ? state.hotspots.filter(h => siblings.includes(h.scene_id)) : await run(db.from('hotspots').select('*').in('scene_id', siblings).eq('status', 'published').order('sort_order'));
  return rows.filter(h => h.scene_id === scene || h.style?.all && h.target_scene_id !== scene);
};
/** Catat kunjungan. Kunjungan pengelola yang sedang masuk tidak dihitung, dan kegagalannya tidak mengganggu tur. */
export async function countView(scene) { if (!state.offline && !(await db.auth.getSession()).data.session) await db.rpc('view_scene', { p_scene: scene }); }
/** Kenangan di satu scene. Pengelola yang sedang login juga menerima yang menunggu, dan `k` apa pun statusnya; RLS menolak itu untuk pengunjung. */
export async function comments(scene, k) {
  if (state.offline) return [];
  const q = db.from('comments').select('*').eq('scene_id', scene), { data } = await db.auth.getSession();
  const rows = await run((data.session ? q : q.eq('moderation_status', 'approved')).order('published_at', { ascending: false }).limit(200));
  return rows.filter(c => c.moderation_status !== 'rejected' || c.id === k);
}
export const moderateComment = (id, moderation_status) => run(db.from('comments').update({ moderation_status }).eq('id', id).select().single());
export const ratings = (building, { star, page = 0, size = 5 }) => {
  let q = db.from('ratings').select('*', { count: 'exact' }).eq('building_id', building).eq('moderation_status', 'approved');
  if (star) q = q.eq('rating', star);
  return run(q.order('created_at', { ascending: false }).range(page * size, page * size + size - 1));
};
const needOnline = () => { if (state.offline) throw new Error('Server sedang tidak terjangkau. Coba lagi nanti.'); };
export async function sendRating(f) {
  needOnline();
  await run(db.rpc('submit_rating', { p_building: f.building, p_rating: +f.rating, p_nickname: f.nickname, p_title: f.title, p_content: f.content, p_visitor: visitor(), p_website: f.website }));
}
export async function sendComment(f, photo) {
  needOnline();
  let path = null;
  if (photo) {
    const blob = await shrink(photo, 1600);
    path = `${crypto.randomUUID()}.jpg`;
    const { error } = await db.storage.from('comment-photos').upload(path, blob, { contentType: 'image/jpeg' });
    if (error) throw new Error('Foto gagal diunggah. Coba foto lain atau kirim tanpa foto.');
  }
  await run(db.rpc('submit_comment', { p_scene: f.scene, p_pitch: f.pitch, p_yaw: f.yaw, p_nickname: f.nickname, p_title: f.title, p_content: f.content, p_category: f.category || null, p_visitor: visitor(), p_photo: path, p_website: f.website }));
}
export const reportComment = id => run(db.rpc('report_comment', { p_comment: id, p_visitor: visitor() }));
export const commentPhoto = async path => (await db.storage.from('comment-photos').createSignedUrl(path, 3600)).data?.signedUrl;

/** Kecilkan foto di perangkat. Menggambar ulang di canvas juga membuang EXIF, termasuk lokasi GPS pengunjung. */
export async function shrink(file, max, type = 'image/jpeg', q = .82) {
  const img = await createImageBitmap(file).catch(() => { throw new Error('Berkas ini bukan gambar yang bisa dibaca.'); });
  const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); img.close();
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('Gambar gagal diproses.')), type, q));
}
