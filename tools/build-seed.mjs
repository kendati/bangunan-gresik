// Menyusun data awal: panorama drone. Keluaran: assets/data/seed.json dan supabase/seed.sql.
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
      altitude_m: alt, heading, is_sample: false, sort_order: j, status: 'published', settings: {} });
  });
});
// Panorama yang tersimpan di akun Kuula dinas, ditampilkan lewat embed resmi (berkasnya tidak disalin). [slug, judul, deskripsi, tautan, gambar pratinjau]
const kuula = {
  'gelora-joko-samudro': [
    ['depan-stadion', 'Depan Stadion', 'Fasad stadion dengan papan nama Gelora Joko Samudro.', 'LTGkD', '6a97-e74c-1216-4130'],
    ['udara-depan', 'Udara Depan Stadion', 'Lapangan dan lintasan lari dilihat dari atas atap tribun.', 'LTGkg', '6a97-e7de-b4ab-a209'],
    ['tengah-lapangan-60m', 'Atas Lapangan 60 m', 'Tribun beratap dari ketinggian 60 meter di atas lapangan.', 'LTGk9', '6a97-e6ef-2995-7152'],
    ['tribun-vvip', 'Tribun VVIP', 'Ruang kaca dan kursi di tribun VVIP.', 'LTGlS', '6a97-e3b9-7a9e-4147'],
    ['tribun', 'Tribun Penonton', 'Deretan kursi penonton dari dekat.', 'LTGlC', '6a97-e33f-70d5-7251']],
  'alun-alun-gresik': [
    ['udara-40m', 'Udara 40 m', 'Pepohonan di tepi alun-alun, permukiman kota, dan laut di kejauhan, 17 Juni 2026.', 'LJbf2', '6a32-31db-7654-a115']],
  'pendopo-rumah-dinas-bupati': [
    ['dalam-pendopo', 'Di Dalam Pendopo', 'Langit-langit kayu dan ukiran pada tiang serta balok pendopo, 17 Juni 2026.', 'LJb0b', '6a32-2e75-3d56-5119'],
    ['udara-20m', 'Udara 20 m', 'Atap pendopo dan pohon-pohon besar di depannya, 17 Juni 2026.', 'LJbft', '6a32-3243-911a-0213']],
  'gedung-nasional-indonesia': [
    ['tampak-atas', 'Tampak Atas', 'Persimpangan jalan, permukiman kota, dan laut di sekitar GNI.', 'LqbvN', '6a0a-ab1f-1a6d-a103']],
  'pudak-galeri': [
    ['tampak-atas', 'Tampak Atas', 'Permukiman dan kawasan pesisir Gresik dari udara.', 'LCMwd', '6aea-9463-33e5-b105'],
    ['tampak-atas-pepohonan', 'Tampak Atas Pepohonan', 'Deretan pohon dan pertokoan di bawah titik terbang drone.', 'LCMw6', '6aea-94cb-bdb1-4202']],
  'gresik-universal-science': [
    ['taman-selasar', 'Taman dan Selasar', 'Bangunan melingkar terbuka dan taman batu pijak, November 2026.', 'LCTnl', '6aea-eaaa-008a-3630'],
    ['sisi-persawahan', 'Sisi Persawahan', 'Persawahan di tepi kawasan, November 2026.', 'LCTnP', '6aea-eae3-449a-b138'],
    ['jalur-pejalan', 'Jalur Pejalan Kaki', 'Jalur melengkung di samping bangunan kaca, November 2026.', 'LCTnY', '6aea-eb11-7920-a142']]
};
const place = (slug, name, c, address, description, featured, x) => buildings.push({ ...buildings[0], id: id('b:' + slug), slug, name, description, category_id: cat(c), address,
  latitude: null, longitude: null, coord_source: null, coord_verified: false, cover_url: null, featured, sort_order: buildings.length, ...x });
place('gelora-joko-samudro', 'Gelora Joko Samudro', 'Gedung Olahraga', 'Jalan Veteran, Singosari, Kabupaten Gresik',
  'Stadion di Jalan Veteran dengan lapangan sepak bola, lintasan lari, dan tribun beratap. Lihat fasadnya, tribun VVIP, kursi penonton, dan seluruh lapangan dari udara.', true,
  { latitude: -7.1855067, longitude: 112.6506165, coord_source: 'OpenStreetMap (way 628927306)', coord_verified: true });
place('pudak-galeri', 'Pudak Galeri', 'Fasilitas Pelayanan Masyarakat', 'Jalan Pahlawan, Kabupaten Gresik',
  'Pusat pameran produk unggulan dan kuliner Gresik. Panorama yang tersedia diambil dari udara.', false, {});
place('alun-alun-gresik', 'Alun-Alun Gresik', 'Infrastruktur Publik', 'Kabupaten Gresik',
  'Alun-alun di kawasan kota Gresik, dipotret dari ketinggian 40 meter. Permukiman padat dan laut terlihat di sekelilingnya.', true,
  { latitude: -7.1571892, longitude: 112.6560321, coord_source: 'OpenStreetMap (relation 9117118)', coord_verified: true });
place('pendopo-rumah-dinas-bupati', 'Pendopo Rumah Dinas Bupati', 'Bangunan Pemerintahan', 'Kabupaten Gresik',
  'Pendopo dengan tiang dan balok kayu berukir. Lihat bagian dalamnya, lalu atap dan halamannya dari udara.', true, {});
place('gedung-nasional-indonesia', 'Gedung Nasional Indonesia (GNI)', 'Cagar Budaya', 'Jalan Pahlawan, Kabupaten Gresik',
  'Gedung pertunjukan di persimpangan Jalan Pahlawan. Panorama yang tersedia diambil dari udara.', true, {});
for (const [slug, list] of Object.entries(kuula)) {
  const b = buildings.find(x => x.slug === slug), n = scenes.filter(s => s.building_id === b.id).length;
  list.forEach(([s, title, description, link, img], j) => scenes.push({ ...scenes[0], id: id(`s:${slug}/${s}`), building_id: b.id, slug: s, title, description, provider: 'kuula', panorama_url: null, panorama_sd_url: null,
    kuula_url: 'https://kuula.co/share/' + link, thumbnail_url: `https://files.kuula.io/${img}/01-cover.jpg`, initial_pitch: 0, initial_yaw: 0, latitude: null, longitude: null, altitude_m: null, heading: null, sort_order: n + j }));
  b.cover_url ??= `https://files.kuula.io/${list[0][4]}/01-cover.jpg`;
}
// Foto lama disisipkan ke garis waktu foto terkini yang paling dekat, bukan menjadi titik sendiri.
const past = { 'sekolah-rakyat/udara-konstruksi': 'sekolah-rakyat/udara-74m' };
for (const [o, n] of Object.entries(past)) scenes.find(s => s.id === id('s:' + o)).settings = { past_of: id('s:' + n) };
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

// Foto Kuula tidak membawa GPS. Arah berikut dibaca dari penanda yang terlihat di panorama, jadi perkiraan mata. asal: [[tujuan, pitch, yaw]]
const G = 'gelora-joko-samudro/', U = 'gresik-universal-science/', P = 'pendopo-rumah-dinas-bupati/', A = 'alun-alun-gresik/udara-40m', K = 'pudak-galeri/';
for (const [from, list] of Object.entries({
  [G + 'depan-stadion']: [[G + 'udara-depan', 32, 0], [G + 'tengah-lapangan-60m', 12, 0], [G + 'tribun-vvip', -6, 0]],
  [G + 'udara-depan']: [[G + 'depan-stadion', -52, 0], [G + 'tribun-vvip', -38, 0], [G + 'tengah-lapangan-60m', -26, 0]],
  [G + 'tengah-lapangan-60m']: [[G + 'udara-depan', 14, 0], [G + 'depan-stadion', -4, 0], [G + 'tribun-vvip', -21, 0], [G + 'tribun', -36, 0]],
  [G + 'tribun-vvip']: [[G + 'depan-stadion', -4, 0], [G + 'tengah-lapangan-60m', 20, 180], [G + 'tribun', -25, 180]],
  [G + 'tribun']: [[G + 'tribun-vvip', 8, 0], [G + 'tengah-lapangan-60m', 25, 180]],
  [U + 'taman']: [[U + 'taman-selasar', -6, -58], [U + 'jalur-pejalan', -6, 62], [U + 'sisi-persawahan', -4, 14]],
  [U + 'taman-selasar']: [[U + 'taman', -2, -51], [U + 'jalur-pejalan', -2, -81], [U + 'sisi-persawahan', -4, -157]],
  [U + 'jalur-pejalan']: [[U + 'taman', -2, -82], [U + 'taman-selasar', -2, -52], [U + 'sisi-persawahan', -4, -12]],
  [U + 'sisi-persawahan']: [[U + 'taman', 0, -107], [U + 'taman-selasar', -3, -69], [U + 'jalur-pejalan', -4, -170]],
  [P + 'dalam-pendopo']: [[P + 'udara-20m', 40, 180], [A, 0, 0]],
  [P + 'udara-20m']: [[P + 'dalam-pendopo', -32, 0], [A, 8, 0]],
  [A]: [[P + 'udara-20m', -8, 180], [P + 'dalam-pendopo', -24, 180]],
  [K + 'tampak-atas']: [[K + 'tampak-atas-pepohonan', -35, 15]],
  [K + 'tampak-atas-pepohonan']: [[K + 'tampak-atas', 35, -155]]
})) for (const [to, pitch, yaw] of list) {
  const a = S(from), b = S(to), B2 = buildings.find(x => x.id === b.building_id);
  hs(a.id, 'scene', a.building_id === b.building_id ? b.title : `${B2.name}: ${b.title}`, pitch, yaw, { target_scene_id: b.id, target_building_id: b.building_id });
}

const info = (p, t, pitch, yaw, description) => hs(S(p).id, 'info', t, pitch, yaw, { description });
info('sekolah-rakyat/gerbang', 'Papan nama gerbang', -7, 4, 'Tulisan pada gapura: Sekolah Rakyat Terintegrasi 1 Kab. Gresik.');
info('gresik-universal-science/taman', 'Gresik Universal Science', 26, 4, 'Nama bangunan terpasang di sekeliling dinding atas, di bawah rangka kubah.');
info('kantor-dckpkp/fasad-malam', 'Papan nama kantor', 7, -7, 'Tulisan pada fasad: Dinas Cipta Karya, Perumahan dan Kawasan Permukiman Kabupaten Gresik.');
hs(S('kantor-dckpkp/fasad-malam').id, 'link', 'Situs resmi DCKPKP', 2, 12, { description: 'Informasi layanan dan berita dinas.', target_url: 'https://dckpkp.gresikkab.go.id/' });

// Arah GNI dan Alun-Alun dicocokkan dari pelabuhan, cerobong, dan gedung putih bertingkat yang terlihat di kedua panorama.
const gni = S('gedung-nasional-indonesia/tampak-atas'), alun = S(A);
hs(gni.id, 'scene', 'Alun-Alun Gresik: Udara 40 m', -6, 64, { target_scene_id: alun.id, target_building_id: alun.building_id });
hs(alun.id, 'scene', 'Gedung Nasional Indonesia (GNI)', 0, -170, { target_scene_id: gni.id, target_building_id: gni.building_id });

// Posisi dan arah kompas foto Kuula, dicocokkan dengan citra satelit Esri lewat bangunan yang terlihat. Diisi setelah hotspot dihitung, karena bukan GPS.
for (const [p, [latitude, longitude, heading]] of Object.entries({
  'gelora-joko-samudro/depan-stadion': [-7.184855, 112.649242, 109],
  'gelora-joko-samudro/udara-depan': [-7.184802, 112.649092, 109],
  'gelora-joko-samudro/tengah-lapangan-60m': [-7.185371, 112.650766, 289],
  'gelora-joko-samudro/tribun-vvip': [-7.185148, 112.650106, 289],
  'gelora-joko-samudro/tribun': [-7.185206, 112.650283, 289],
  'alun-alun-gresik/udara-40m': [-7.15719, 112.65603, 3],
  'pendopo-rumah-dinas-bupati/udara-20m': [-7.158035, 112.65589, 10],
  'pendopo-rumah-dinas-bupati/dalam-pendopo': [-7.15789, 112.65589, 10],
  'gedung-nasional-indonesia/tampak-atas': [-7.16214, 112.65556, 304],
  'pudak-galeri/tampak-atas': [-7.16039, 112.65487, 95],
  'pudak-galeri/tampak-atas-pepohonan': [-7.16003, 112.65491, 82],
  'gresik-universal-science/taman-selasar': [-7.280809, 112.442492, 344],
  'gresik-universal-science/jalur-pejalan': [-7.281038, 112.442057, 140],
  'gresik-universal-science/sisi-persawahan': [-7.281219, 112.442519, 90]
})) Object.assign(S(p), { latitude, longitude, heading });
for (const [slug, latitude, longitude] of [['gedung-nasional-indonesia', -7.16156, 112.65493], ['pendopo-rumah-dinas-bupati', -7.15789, 112.65589], ['pudak-galeri', -7.16039, 112.65487]])
  Object.assign(B(slug), { latitude, longitude, coord_source: 'Citra satelit Esri, dicocokkan dengan panorama' });

const off = 'https://dckpkp.gresikkab.go.id/';
const site_settings = [
  { key: 'site', value: { title: 'JESIKA', subtitle: 'Jelajah Gresik Asyik', tagline: 'Melihat Gresik Lebih Dekat, Menjelajahi Setiap Sudutnya.',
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
const missing = scenes.flatMap(s => [s.panorama_url, s.panorama_sd_url, s.thumbnail_url]).filter(p => p && !p.startsWith('https:') && !fs.existsSync(new URL(p, root)));
console.log(Object.entries(seed).map(([k, v]) => `${k} ${v.length}`).join(', '), '| berkas hilang:', missing.join(' ') || 'tidak ada');
