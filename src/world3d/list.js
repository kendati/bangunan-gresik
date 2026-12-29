import { html, icon } from '../lib/dom.js';
/** Destinasi yang sudah punya data Dunia 3D di assets/dunia3d. Tambahkan slug di sini setelah menjalankan tools/bake_dunia3d.py. */
export const PLACES3D = ['alun-alun-gresik', 'alun-alun-menganti', 'gedung-nasional-indonesia', 'gelora-joko-samudro', 'gresik-universal-science', 'giri-kedaton', 'kantor-dckpkp', 'mini-soccer', 'pendopo-rumah-dinas-bupati', 'pudak-galeri', 'puskesmas-industri', 'sekolah-rakyat'];
/** Destinasi yang muka bangunannya dibuat dari foto 360 (tools/bake_muka3d.py). */
export const MUKA3D = ['alun-alun-menganti'];
export const has3d = b => PLACES3D.includes(b.slug);
/** Gambar kecil Dunia 3D sebuah destinasi. */
export const shot3d = slug => `assets/dunia3d/pratinjau/${slug}.webp`;
/** Sakelar di bilah atas kedua dunia. on: dunia yang sedang dibuka; to3d dan toReal: alamat tujuannya. */
export const worldSwitch = (on, to3d, toReal) => html`<nav class="w-switch" aria-label="Pilih dunia">${[['3d', to3d, 'fa-motorcycle', '3D'], ['real', toReal, 'fa-street-view', 'Real']].map(([k, to, ic, t]) => html`<a data-w="${k}" href="${to}" aria-label="Dunia ${t}"${k === on ? html` aria-current="page"` : ''}>${icon(ic)}<span>${t}</span></a>`)}</nav>`;
