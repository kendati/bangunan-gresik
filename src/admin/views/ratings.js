import { html, stars } from '../../lib/dom.js';
import { all } from '../data.js';
import { moderate } from './moderate.js';
export default async function (el, { title, qs }) {
  const bs = await all('buildings');
  return moderate(el, { table: 'ratings', title, qs, body: r => html`${stars(r.rating)}<h2>${r.review_title || 'Tanpa judul'}</h2><p class="pre">${r.review_content}</p><p>${bs.find(b => b.id === r.building_id)?.name}</p>` });
}
