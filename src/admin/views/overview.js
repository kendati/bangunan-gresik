import { html, render, date } from '../../lib/dom.js';
import { all, count } from '../data.js';
import { db, run } from '../../services/api.js';
export default async function (el, { me, title }) {
  const [c, r, b, s, rep] = await Promise.all([count('comments', 'moderation_status', 'pending'), count('ratings', 'moderation_status', 'pending'), all('buildings'), all('scenes'), run(db.from('comments').select('*').gt('report_count', 0).eq('moderation_status', 'approved').order('report_count', { ascending: false }).limit(10))]);
  const noPano = b.filter(x => x.status === 'published' && !s.some(y => y.building_id === x.id && y.status === 'published')), unver = b.filter(x => !x.coord_verified && x.status !== 'archived'), draft = [...b, ...s].filter(x => x.status === 'draft').length;
  render(el, html`<h1>${title}</h1><section class="todo">${c + r + rep.length ? html`${c ? html`<a href="#/kenangan"><strong>${c}</strong> kenangan menunggu persetujuan</a>` : ''}${r ? html`<a href="#/ulasan"><strong>${r}</strong> ulasan menunggu persetujuan</a>` : ''}${rep.length ? html`<a href="#/kenangan?f=reported"><strong>${rep.length}</strong> kenangan dilaporkan pengunjung</a>` : ''}` : html`<p>Tidak ada kiriman yang menunggu. Kiriman baru dari pengunjung akan muncul di sini.</p>`}</section>
    <h2>Perlu dilengkapi</h2><ul class="plain">${unver.map(x => html`<li><a href="#/peta">${x.name}</a>: koordinat belum diverifikasi</li>`)}${noPano.map(x => html`<li><a href="#/scene?b=${x.id}">${x.name}</a>: terbit tanpa panorama</li>`)}${!unver.length && !noPano.length ? html`<li>Semua lokasi terbit sudah lengkap.</li>` : ''}</ul>
    <h2>Isi situs</h2><p>${b.filter(x => x.status === 'published').length} bangunan dan ${s.filter(x => x.status === 'published').length} scene terbit, ${draft} draf.</p>
    <div class="row"><a class="btn primary" href="#/bangunan?new=1">Tambah bangunan</a><a class="btn" href="#/scene?new=1">Tambah panorama</a><a class="btn" href="#/hotspot">Buka Hotspot Studio</a></div>`);
}
