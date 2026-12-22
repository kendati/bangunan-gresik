// Menyusun data awal: TOUR_DATA lama + panorama drone. Keluaran: assets/data/seed.json dan supabase/seed.sql.
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url);
const id = s => createHash('md5').update('jelajah-gresik:' + s).digest('hex').replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12})$/, '$1-$2-4$3-a$4-$5');
const meta = JSON.parse(fs.readFileSync(new URL('tools/drone-meta.json', root))); // [lat, lng, tinggi, heading, yaw, pitch]

const categories = [
  ['building', 'Bangunan Pemerintahan', 'fa-landmark'], ['building', 'Gedung Olahraga', 'fa-futbol'], ['building', 'Pendidikan', 'fa-graduation-cap'],
  ['building', 'Tempat Ibadah', 'fa-mosque'], ['building', 'Infrastruktur Publik', 'fa-road'], ['building', 'Kawasan Permukiman', 'fa-house-chimney'],
  ['building', 'Cagar Budaya', 'fa-monument'], ['building', 'Fasilitas Pelayanan Masyarakat', 'fa-hospital'],
  ['comment', 'Kenangan', 'fa-heart'], ['comment', 'Cerita', 'fa-book-open'], ['comment', 'Apresiasi', 'fa-star'],
  ['comment', 'Informasi', 'fa-circle-info'], ['comment', 'Pengalaman pribadi', 'fa-user']
].map(([kind, name, icon], i) => ({ id: id('cat:' + kind + name), kind, name, icon, sort_order: i }));
const cat = n => categories.find(c => c.name === n).id;

// slug, nama, kategori, alamat, deskripsi, unggulan, [[scene, judul, deskripsi, terbit]]
const src = [
  ['sekolah-rakyat', 'Sekolah Rakyat Terintegrasi 1 Kabupaten Gresik', 'Pendidikan', 'Racitengah, Kabupaten Gresik',
    'Kompleks sekolah beratap genteng merah di kawasan Racitengah. Jelajahi gerbang, aula, gedung dua lantai, dan lapangan basket dari dekat, lalu lihat seluruh kawasan dari udara.', true, [
      ['gerbang', 'Gerbang Utama', 'Gapura masuk bertuliskan nama sekolah.'],
      ['depan-aula', 'Depan Aula', 'Jalan lingkar di depan aula terbuka.'],
      ['aula', 'Di Dalam Aula', 'Suasana aula saat sebuah acara berlangsung.'],
      ['gedung-dua-lantai', 'Halaman Gedung Dua Lantai', 'Halaman dalam dengan tangga dan kanopi.'],
      ['lapangan-basket', 'Lapangan Basket', 'Lapangan olahraga di tepi kawasan.'],
      ['lahan-terbuka', 'Lahan Terbuka', 'Lahan di antara deretan bangunan.'],
      ['udara-71m', 'Udara 71 m', 'Panorama udara dari ketinggian sekitar 71 meter.'],
      ['udara-74m', 'Udara 74 m', 'Panorama udara dari ketinggian sekitar 74 meter.'],
      ['udara-101m', 'Udara 101 m', 'Panorama udara dari ketinggian sekitar 101 meter.'],
      ['udara-133m', 'Udara 133 m', 'Panorama udara dari ketinggian sekitar 133 meter.'],
      ['udara-208m', 'Udara 208 m', 'Panorama udara dari ketinggian sekitar 208 meter.'],
      ['udara-konstruksi', 'Masa Konstruksi', 'Kawasan saat sebagian besar bangunan masih dikerjakan.']]],
  ['gresik-universal-science', 'Gresik Universal Science', 'Pendidikan', 'Kedungpring, Kabupaten Gresik',
    'Tiga bangunan melingkar dengan rangka kubah terbuka, dihubungkan selasar dan dikelilingi taman serta persawahan.', true, [
      ['taman', 'Taman Depan', 'Berdiri di taman, menghadap ketiga bangunan.'],
      ['udara-43m', 'Udara 43 m', 'Melihat struktur kubah dari atas.'],
      ['udara-106m', 'Udara 106 m', 'Kawasan dan persawahan di sekitarnya.']]],
  ['gelora-joko-samudro', 'Gelora Joko Samudro', 'Gedung Olahraga', 'Jalan Veteran, Singosari, Kabupaten Gresik',
    'Stadion utama Kabupaten Gresik yang digunakan untuk pertandingan sepak bola, latihan atlet, dan berbagai kegiatan olahraga serta acara besar masyarakat. Panorama yang tersedia mendokumentasikan sisi luar dan lereng di sekitar stadion.', true, [
      ['sisi-tribun', 'Sisi Tribun', 'Jalur paving di samping tribun beratap.'],
      ['lereng-barat', 'Lereng Sisi Barat', 'Lereng tanah di bawah stadion.'],
      ['lereng-timur', 'Lereng Sisi Timur', 'Lanjutan lereng ke arah timur.'],
      ['dinding-penahan', 'Dinding Penahan', 'Area dinding penahan di kaki lereng.']]],
  ['giri-kedaton', 'Situs Giri Kedaton', 'Cagar Budaya', 'Jalan Sunan Giri, Kabupaten Gresik',
    'Situs berundak di perbukitan Giri. Dari udara terlihat teras-teras batu, jalur tangga, dan permukiman di sekelilingnya.', true, [
      ['udara-48m', 'Udara 48 m', 'Panorama udara tepat di atas teras situs.']]],
  ['alun-alun-menganti', 'Alun-Alun Menganti', 'Infrastruktur Publik', 'Ruas Jalan Bringkang - Menganti, Kabupaten Gresik',
    'Dokumentasi area alun-alun di tepi ruas Jalan Bringkang - Menganti. Saat dipotret, sebagian area masih berupa lahan terbuka dan sisa material.', false, [
      ['udara-15m', 'Udara 15 m', 'Area alun-alun dari ketinggian rendah.'],
      ['udara-51m', 'Udara 51 m', 'Alun-alun dan permukiman sekitarnya.'],
      ['area-tengah', 'Area Tengah', 'Bagian tengah area.'],
      ['sisi-timur', 'Sisi Timur', 'Lahan terbuka di sisi timur.'],
      ['trotoar', 'Trotoar', 'Jalur pejalan kaki di bawah pepohonan.']]],
  ['kantor-dckpkp', 'Kantor DCKPKP Kabupaten Gresik', 'Bangunan Pemerintahan', 'Jl. Dr. Wahidin Sudirohusodo No. 247, Kabupaten Gresik 61124',
    'Kantor Dinas Cipta Karya, Perumahan dan Kawasan Permukiman Kabupaten Gresik, dipotret pada siang dan malam hari.', false, [
      ['halaman-upacara', 'Halaman Kantor', 'Halaman paving saat sebuah acara berlangsung.'],
      ['fasad-malam', 'Fasad Malam Hari', 'Bagian depan kantor dengan lampu hias.'],
      ['teras-malam', 'Teras Malam Hari', 'Area parkir dan teras depan.'],
      ['ruang-kerja', 'Ruang Kerja', 'Bagian dalam salah satu ruang kerja.'],
      ['udara-malam', 'Udara Malam 170 m', 'Lampu kota dan jalan dari ketinggian sekitar 170 meter.']]],
  ['mini-soccer', 'Lapangan Mini Soccer', 'Gedung Olahraga', 'Dahanrejo, Kabupaten Gresik',
    'Lapangan rumput sintetis yang dipotret pada malam hari saat turnamen Bupati Cup.', false, [
      ['udara-13m', 'Udara 13 m', 'Seluruh lapangan di bawah lampu sorot.'],
      ['tepi-lapangan', 'Tepi Lapangan', 'Suasana tim dan penonton di tepi lapangan.']]],
  ['puskesmas-industri', 'Puskesmas Industri', 'Fasilitas Pelayanan Masyarakat', 'Jalan Arif Rahman Hakim, Pekauman, Kabupaten Gresik',
    'Panorama dari atas atap di Jalan Arif Rahman Hakim, memperlihatkan permukiman dan jalan di sekitarnya.', false, [
      ['udara-22m', 'Udara 22 m', 'Lingkungan sekitar dari ketinggian sekitar 22 meter.']]]
];

const buildings = [], scenes = [], hotspots = [];
const hs = (scene_id, type, title, pitch, yaw, x = {}) => hotspots.push({
  id: id(`hs:${scene_id}:${type}:${title}`), scene_id, type, title, description: '', pitch: +pitch.toFixed(1), yaw: +yaw.toFixed(1), target_scene_id: null,
  target_building_id: null, target_url: null, media_url: null, icon: null, transition: 'zoom', sort_order: hotspots.length, status: 'published', ...x });

src.forEach(([slug, name, c, address, description, featured, sc], i) => {
  const first = meta[`${slug}/${sc[0][0]}`];
  const b = { id: id('b:' + slug), slug, name, description, category_id: cat(c), address, latitude: first[0], longitude: first[1], coord_source: 'GPS drone (metadata foto)',
    coord_verified: true, year_built: null, facts: [], gallery: [], cover_url: `assets/panoramas/${slug}/${sc[0][0]}-thumb.webp`, featured, is_sample: false, legacy: null, sort_order: i, status: 'published' };
  buildings.push(b);
  sc.forEach(([s, title, d], j) => {
    const [lat, lng, alt, heading, yaw, pitch] = meta[`${slug}/${s}`], p = `assets/panoramas/${slug}/${s}`;
    // Foto ini tidak punya titik GPS sendiri (kamera belum terkunci satelit).
    const gps = lat !== 0;
    scenes.push({ id: id(`s:${slug}/${s}`), building_id: b.id, slug: s, title, description: d, provider: 'local_pannellum', panorama_url: p + '.webp', panorama_sd_url: p + '-sd.webp',
      kuula_url: null, model_url: null, thumbnail_url: p + '-thumb.webp', initial_pitch: pitch, initial_yaw: yaw, initial_hfov: 100, latitude: gps ? lat : null, longitude: gps ? lng : null,
      altitude_m: alt, heading, is_sample: false, sort_order: j, status: 'published' });
  });
});
const B = s => buildings.find(b => b.slug === s), S = p => scenes.find(s => s.id === id('s:' + p));
const mini = S('mini-soccer/tepi-lapangan');
Object.assign(B('mini-soccer'), { latitude: mini.latitude, longitude: mini.longitude });
B('sekolah-rakyat').cover_url = 'assets/panoramas/sekolah-rakyat/udara-74m-thumb.webp';

// Hotspot perpindahan dihitung dari GPS dan arah kamera drone, ke scene terdekat di bangunan yang sama.
const wrap = a => ((a + 540) % 360) - 180, deg = r => r * 180 / Math.PI;
for (const a of scenes) {
  const near = scenes.filter(b => b !== a && b.building_id === a.building_id && a.latitude && b.latitude).map(b => {
    const n = (b.latitude - a.latitude) * 111320, e = (b.longitude - a.longitude) * 111320 * Math.cos(a.latitude * Math.PI / 180), up = b.altitude_m - a.altitude_m, d = Math.hypot(n, e);
    return { b, d: Math.hypot(d, up), yaw: wrap(deg(Math.atan2(e, n)) - a.heading), pitch: Math.max(-70, Math.min(45, deg(Math.atan2(up, Math.max(d, 1))))) };
  }).sort((x, y) => x.d - y.d);
  const put = [];
  for (const t of near) {
    if (put.length === 4) break;
    if (Math.abs(t.pitch) < 6) t.pitch = -6;
    while (put.some(o => Math.abs(wrap(o.yaw - t.yaw)) < 14 && Math.abs(o.pitch - t.pitch) < 12)) t.yaw = wrap(t.yaw + 15);
    put.push(t);
    hs(a.id, 'scene', t.b.title, t.pitch, t.yaw, { target_scene_id: t.b.id, target_building_id: t.b.building_id });
  }
}
const [m1, m2] = ['udara-13m', 'tepi-lapangan'].map(s => S('mini-soccer/' + s));
hs(m1.id, 'scene', m2.title, -14, -60, { target_scene_id: m2.id, target_building_id: m2.building_id });
hs(m2.id, 'scene', m1.title, 14, 0, { target_scene_id: m1.id, target_building_id: m1.building_id });

const info = (p, t, pitch, yaw, description) => hs(S(p).id, 'info', t, pitch, yaw, { description });
info('sekolah-rakyat/gerbang', 'Papan nama gerbang', -7, 4, 'Tulisan pada gapura: Sekolah Rakyat Terintegrasi 1 Kab. Gresik.');
info('gresik-universal-science/taman', 'Gresik Universal Science', 26, 4, 'Nama bangunan terpasang di sekeliling dinding atas, di bawah rangka kubah.');
info('gelora-joko-samudro/sisi-tribun', 'Tribun beratap', 20, 30, 'Tribun dengan atap lengkung, terlihat dari jalur paving di sisi luar stadion.');
info('kantor-dckpkp/fasad-malam', 'Papan nama kantor', 7, -7, 'Tulisan pada fasad: Dinas Cipta Karya, Perumahan dan Kawasan Permukiman Kabupaten Gresik.');
hs(S('kantor-dckpkp/fasad-malam').id, 'link', 'Situs resmi DCKPKP', 2, 12, { description: 'Informasi layanan dan berita dinas.', target_url: 'https://dckpkp.gresikkab.go.id/' });

// ---------------------------------------------------------------- migrasi TOUR_DATA lama (berlabel DEMO)
const js = fs.readFileSync(new URL('legacy/script.js', root), 'utf8');
const pick = (n) => js.slice(js.indexOf('const ' + n), js.indexOf('\n};', js.indexOf('const ' + n)) + 3).replace(`const ${n} =`, 'return');
const TOUR = new Function(pick('TOUR_DATA'))(), COORD = new Function(pick('MANUAL_COORDINATES'))();
const slugOf = { home: 'demo-beranda', gelora: 'gelora-joko-samudro', islamicCenter: 'islamic-center-gresik', sekolahRakyat: 'sekolah-rakyat', pendopo: 'pendopo-kabupaten-gresik' };
const catOf = { Beranda: null, Olahraga: 'Gedung Olahraga', Ibadah: 'Tempat Ibadah', Pendidikan: 'Pendidikan', Pemerintahan: 'Bangunan Pemerintahan' };
for (const [k, t] of Object.entries(TOUR)) {
  const slug = slugOf[k], legacy = { key: k, title: t.title, description: t.description, area: t.area, ticket: t.ticket, hours: t.hours, source: t.source, mapPosition: t.mapPosition, coordinates: COORD[k] };
  let b = B(slug);
  if (b) b.legacy = legacy;
  else {
    b = { id: id('b:' + slug), slug, name: t.title, description: t.description, category_id: catOf[t.category] ? cat(catOf[t.category]) : null, address: t.area || null,
      latitude: COORD[k]?.lat ?? null, longitude: COORD[k]?.lng ?? null, coord_source: COORD[k] ? 'Perkiraan dari data demo lama' : null, coord_verified: false, year_built: null, facts: [], gallery: [],
      cover_url: t.thumb, featured: false, is_sample: true, legacy, sort_order: 100 + buildings.length, status: k === 'home' ? 'draft' : 'published' };
    buildings.push(b);
  }
  scenes.push({ id: id('s:demo/' + k), building_id: b.id, slug: 'demo', title: `${t.title} (DEMO)`, description: 'Panorama sampel buatan dari versi lama, bukan foto lokasi sebenarnya.', provider: 'local_pannellum',
    panorama_url: t.image, panorama_sd_url: null, kuula_url: null, model_url: null, thumbnail_url: t.thumb, initial_pitch: t.initialView.pitch, initial_yaw: t.initialView.yaw, initial_hfov: t.initialView.hfov,
    latitude: null, longitude: null, altitude_m: null, heading: null, is_sample: true, sort_order: 99, status: b.is_sample && k !== 'home' ? 'published' : 'draft' });
}
for (const [k, t] of Object.entries(TOUR)) {
  const sid = id('s:demo/' + k);
  for (const m of t.menu || []) hs(sid, 'scene', m.label, m.pitch, m.yaw, { target_scene_id: id('s:demo/' + m.sceneId), target_building_id: B(slugOf[m.sceneId]).id });
  for (const h of t.hotspots || []) hs(sid, { photo: 'image', video: 'video', info: 'info', scene: 'scene' }[h.type], `${h.text || 'Foto detail'} (DEMO)`, h.pitch, h.yaw, { description: h.caption || '', media_url: h.image || h.video || null });
}

const off = 'https://dckpkp.gresikkab.go.id/';
const site_settings = [
  { key: 'site', value: { title: 'JELAJAH GRESIK', subtitle: 'Interactive 360° & 3D Building Explorer', tagline: 'Melihat Gresik Lebih Dekat, Menjelajahi Setiap Sudutnya.',
    description: 'Masuki bangunan dan ruang publik Kabupaten Gresik lewat panorama drone 360°. Putar pandangan, berpindah lokasi, dan tinggalkan kenangan di titik yang berarti bagi Anda.',
    hero_scene: 'gresik-universal-science/taman', background_audio: '' } },
  { key: 'dckpkp', value: {
    intro: 'Di balik gedung, permukiman, dan jaringan air minum yang dipakai warga Gresik ada pekerjaan yang jarang terlihat. Halaman ini memperkenalkan dinas yang menanganinya, dengan materi dari situs resmi DCKPKP.',
    profile: 'DCKPKP adalah unsur pelaksana urusan pemerintahan di bidang pekerjaan umum, penataan ruang, serta perumahan dan kawasan permukiman. Peraturan Bupati Gresik Nomor 55 Tahun 2021 menggabungkan fungsi Cipta Karya ke dalam struktur dinas ini.',
    vision: 'Terwujudnya pembangunan sarana dan prasarana bidang pekerjaan umum yang mantap dan berkesinambungan',
    mission: ['Memantapkan manajemen pengelolaan pembangunan bidang pekerjaan umum.', 'Mewujudkan ketersediaan sarana dan prasarana bidang pekerjaan umum secara profesional.', 'Memberikan pelayanan yang berkualitas kepada masyarakat di bidang pekerjaan umum.'],
    duty: 'Kepala Dinas memimpin, merumuskan, membina, mengendalikan, dan mempertanggungjawabkan kebijakan teknis bidang Pekerjaan Umum Cipta Karya dan Jasa Konstruksi, Perumahan dan Kawasan Permukiman.',
    functions: ['Mengoordinasikan perencanaan program dan kegiatan.', 'Menyelaraskan program dan kebijakan.', 'Menyusun petunjuk teknis dan petunjuk pelaksanaan.', 'Mengoordinasikan pelayanan administrasi program.', 'Melaksanakan program dan mengendalikan kegiatan.', 'Membina dan memfasilitasi program.', 'Memantau, mengevaluasi, dan melaporkan pelaksanaan program.'],
    focus: [
      { title: 'Sistem Penyediaan Air Minum', text: 'Pengembangan SPAM termasuk fokus strategis dinas.', icon: 'fa-faucet-drip' },
      { title: 'Kawasan permukiman', text: 'Penuntasan kawasan permukiman kumuh dan hunian yang layak serta sehat.', icon: 'fa-house-chimney' },
      { title: 'Bangunan cagar budaya', text: 'Pelestarian bangunan cagar budaya termasuk fokus strategis dinas.', icon: 'fa-monument' },
      { title: 'Jasa konstruksi', text: 'Pembekalan dan uji kompetensi tenaga kerja konstruksi.', icon: 'fa-helmet-safety' },
      { title: 'Bangunan gedung dan lingkungan', text: 'Bagian dari urusan Cipta Karya. Rincian programnya belum dimuat di halaman profil resmi.', icon: 'fa-building' },
      { title: 'Prasarana perumahan', text: 'Penyerahan prasarana, sarana, dan utilitas perumahan dilayani oleh dinas.', icon: 'fa-road' }],
    services: ['Penyedotan dan pengolahan air limbah domestik', 'Permohonan pindah atau keluar Rusunawa', 'Pencatatan perhimpunan pemilik dan penghuni satuan rumah susun', 'Bantuan rumah bagi korban bencana', 'Bantuan rumah bagi warga terdampak relokasi program pemerintah', 'Penyerahan prasarana, sarana, dan utilitas perumahan', 'Bantuan rumah tidak layak huni (RTLH)'],
    services_url: off + 'pages/daftar-layanan',
    structure_image: 'assets/images/dckpkp/struktur-organisasi.png', logo: 'assets/images/dckpkp/logo.png',
    news: [
      { title: 'Pembekalan dan uji kompetensi untuk tenaga kerja konstruksi', date: '2026-11-02', url: off + 'detail-post/dckpkp-gresik-gelar-pembekalan-dan-uji-kompetensi-siapkan-tenaga-kerja-tersertifikasi-dan-berdaya-saing' },
      { title: 'Survei RTLH 2026 rampung', date: '2026-08-24', url: off + 'detail-post/wujudkan-hunian-layak-dan-sehat-dinas-ckpkp-kabupaten-gresik-rampungkan-survei-rtlh-2026' },
      { title: 'Dukungan untuk TMMD Kodim 0817 di Desa Slempit', date: '2026-05-21', url: off + 'detail-post/ckpkp-tmmd' }],
    news_url: off + 'category/berita', infographics_url: off + 'category/infografis',
    contact: { address: 'Jl. Dr. Wahidin Sudirohusodo No. 247, Kabupaten Gresik, Jawa Timur 61124', phone: '0851-1132-6655', email: 'dinasckpkp@gresikkab.go.id', instagram: 'https://www.instagram.com/dckpkpgresik', website: off },
    sources: [off + 'pages/profil', off + 'pages/visi-dan-misi', off + 'pages/tugas-dan-fungsi', off + 'pages/struktur-organisasi', off + 'pages/daftar-layanan'], retrieved: '2026-12-22' } }
];

const seed = { categories, buildings, scenes, hotspots, site_settings };
fs.mkdirSync(new URL('assets/data/', root), { recursive: true });
fs.writeFileSync(new URL('assets/data/seed.json', root), JSON.stringify(seed));
const q = v => `'${JSON.stringify(v).replace(/'/g, "''")}'`;
fs.writeFileSync(new URL('supabase/seed.sql', root), '-- Dibuat oleh tools/build-seed.mjs. Aman dijalankan ulang: baris yang sudah ada tidak ditimpa.\nset standard_conforming_strings = on;\n'
  + Object.entries(seed).map(([t, rows]) => { const c = Object.keys(rows[0]).join(', '); return `insert into public.${t} (${c})\nselect ${c} from jsonb_populate_recordset(null::public.${t}, ${q(rows)}::jsonb)\non conflict do nothing;\n`; }).join('\n'));
const missing = scenes.flatMap(s => [s.panorama_url, s.panorama_sd_url, s.thumbnail_url]).filter(p => p && !fs.existsSync(new URL(p, root)));
console.log(Object.entries(seed).map(([k, v]) => `${k} ${v.length}`).join(', '), '| berkas hilang:', missing.join(' ') || 'tidak ada');
