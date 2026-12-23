import { html, render } from '../../lib/dom.js';
import { all } from '../data.js';
import { commentPhoto } from '../../services/api.js';
import { moderate } from './moderate.js';
export default async function (el, { title, qs }) {
  const [bs, ss, cs] = await Promise.all([all('buildings'), all('scenes'), all('categories')]);
  return moderate(el, { table: 'comments', title, qs, extra: [['reported', 'Dilaporkan']], body: c => { const b = bs.find(x => x.id === c.building_id), s = ss.find(x => x.id === c.scene_id); return html`<h2>${c.title}</h2><p class="pre">${c.content}</p>${c.photo_path && html`<div data-ph="${c.photo_path}"></div>`}<p><a href="../#/tur/${b?.slug}/${s?.slug}?v=${c.pitch},${c.yaw},70&k=${c.id}" target="_blank">Lihat titiknya di ${b?.name}, ${s?.title}</a> <span class="tag">${cs.find(x => x.id === c.category_id)?.name || 'Tanpa kategori'}</span></p>`; },
    after: (_, root) => root.querySelectorAll('[data-ph]').forEach(async d => { const u = await commentPhoto(d.dataset.ph); render(d, u ? html`<img src="${u}" alt="Foto kiriman">` : html`<p class="note">Foto tidak bisa dimuat.</p>`); }) });
}
