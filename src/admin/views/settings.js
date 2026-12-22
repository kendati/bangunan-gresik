import { $, html, render, busy, toast } from '../../lib/dom.js';
import { all } from '../data.js';
import { db, run } from '../../services/api.js';
import { fieldsHtml, read, wire } from '../form.js';
const F = {
  pengaturan: ['site', [{ k: 'title', label: 'Judul', req: 1 }, { k: 'tagline', label: 'Tagline' }, { k: 'description', label: 'Deskripsi halaman depan', type: 'textarea' }, { k: 'hero_scene', label: 'Tujuan tombol Mulai menjelajah', type: 'select' }]],
  dckpkp: ['dckpkp', [{ k: 'intro', label: 'Pengantar', type: 'textarea' }, { k: 'profile', label: 'Profil', type: 'textarea' }, { k: 'duty', label: 'Tugas', type: 'textarea' }, { k: 'vision', label: 'Visi', type: 'textarea', rows: 2 }, { k: 'mission', label: 'Misi', type: 'lines', hint: 'Satu per baris.' }, { k: 'functions', label: 'Fungsi', type: 'lines', rows: 7, hint: 'Satu per baris.' }, { k: 'focus', label: 'Fokus kerja', type: 'table', cols: ['title', 'icon', 'text'], rows: 6, hint: 'Satu per baris: Judul | ikon (misalnya fa-road) | penjelasan' }, { k: 'services', label: 'Layanan', type: 'lines', rows: 7, hint: 'Satu per baris.' }, { k: 'services_url', label: 'Link daftar layanan', type: 'url' },
    { k: 'news', label: 'Berita', type: 'table', cols: ['date', 'title', 'url'], hint: 'Satu per baris: 2026-11-02 | Judul | https://…' }, { k: 'news_url', label: 'Link semua berita', type: 'url' }, { k: 'infographics_url', label: 'Link infografis', type: 'url' }, { k: 'logo', label: 'Logo', type: 'media', kind: 'logo' }, { k: 'structure_image', label: 'Bagan struktur organisasi', type: 'media', kind: 'photo' },
    { k: 'c_address', label: 'Alamat' }, { k: 'c_phone', label: 'Telepon' }, { k: 'c_email', label: 'Email', type: 'email' }, { k: 'c_website', label: 'Situs resmi', type: 'url' }, { k: 'c_instagram', label: 'Instagram', type: 'url' }, { k: 'sources', label: 'Sumber', type: 'lines', hint: 'URL halaman rujukan, satu per baris.' }, { k: 'retrieved', label: 'Tanggal materi diambil', type: 'date' }]]
};
export default async function (el, { title, key }) {
  const [k, fs] = F[key], cur = (await run(db.from('site_settings').select('*').eq('key', k)))[0]?.value || {};
  if (k === 'site') { const [bs, ss] = await Promise.all([all('buildings'), all('scenes')]); fs.find(f => f.k === 'hero_scene').opts = ss.filter(s => s.status === 'published').map(s => { const b = bs.find(x => x.id === s.building_id); return [`${b.slug}/${s.slug}`, `${b.name}: ${s.title}`]; }); }
  const flat = { ...cur, ...Object.fromEntries(Object.entries(cur.contact || {}).map(([a, v]) => ['c_' + a, v])) };
  render(el, html`<h1>${title}</h1><form class="set">${fieldsHtml(fs, flat)}<button class="btn primary">Simpan perubahan</button></form>`);
  const f = $('form', el); wire(f, fs);
  f.onsubmit = e => { e.preventDefault(); busy($('.primary', f), async () => {
    const v = read(f, fs), contact = {}; for (const a of Object.keys(v)) if (a.startsWith('c_')) { contact[a.slice(2)] = v[a]; delete v[a]; }
    if (v.news?.some(n => !/^\d{4}-\d{2}-\d{2}$/.test(n.date) || !/^https:\/\//.test(n.url))) throw new Error('Berita: tulis tanggal sebagai 2026-11-02 dan link diawali https://');
    await run(db.from('site_settings').upsert({ key: k, value: { ...cur, ...v, ...(k === 'dckpkp' ? { contact } : {}) } }, { onConflict: 'key' }).select()); toast('Tersimpan dan tampil di situs.'); }); };
}
