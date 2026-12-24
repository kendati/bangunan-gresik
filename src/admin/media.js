import { db, run } from '../services/api.js';
import { takenDate } from './taken.js';
import { bytes, slugify, modal, html, render, $, on, url, icon } from '../lib/dom.js';

const EXT = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', glb: 'model/gltf-binary', pdf: 'application/pdf' };
export const KIND = { photo: ['Foto', 'jpg,jpeg,png,webp'], panorama: ['Panorama 360°', 'jpg,jpeg,png,webp'], video: ['Video', 'mp4,webm'], audio: ['Audio', 'mp3,wav,ogg,m4a'], model: ['Model 3D', 'glb'], logo: ['Logo', 'jpg,jpeg,png,webp'], document: ['Dokumen', 'pdf,jpg,jpeg,png'] };
export const accept = k => KIND[k][1].split(',').map(e => '.' + e).join(',');
const MAX = 50 * 1048576;

async function put(blob, kind, name, title) {
  const path = `${kind}/${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID().slice(0, 8)}-${slugify(name.replace(/\.[^.]+$/, '')) || 'berkas'}.${name.split('.').pop().toLowerCase()}`;
  const { error } = await db.storage.from('media').upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
  if (error) { console.error(error); throw new Error(/policy|unauthor/i.test(error.message) ? 'Akun ini tidak boleh mengunggah.' : 'Unggahan ditolak server: ' + error.message); }
  const u = db.storage.from('media').getPublicUrl(path).data.publicUrl;
  try { await run(db.from('media_assets').insert({ kind, title, path, url: u, mime: blob.type, size_bytes: blob.size })); } catch (e) { await db.storage.from('media').remove([path]); throw e; }
  return u;
}
const encode = (c, q) => new Promise((res, rej) => c.toBlob(b => b?.type === 'image/webp' ? res(b) : c.toBlob(j => j ? res(j) : rej(new Error('Gambar gagal diproses.')), 'image/jpeg', q), 'image/webp', q));
async function scaled(src, w, h, q) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(src, 0, 0, w, h); const b = await encode(c, q); return [b, c]; }
const ext = b => b.type === 'image/webp' ? 'webp' : 'jpg';

function check(file, kind) {
  const e = file.name.split('.').pop().toLowerCase();
  if (!KIND[kind][1].split(',').includes(e)) throw new Error(`Format .${e} tidak didukung. Pakai: ${KIND[kind][1].replace(/,/g, ', ')}.`);
  return EXT[e];
}
export async function upload(file, kind) {
  if (kind === 'panorama') return (await uploadPanorama(file)).panorama_url;
  const type = check(file, kind);
  let blob = file.type === type ? file : new Blob([file], { type });
  let name = file.name;
  if (type.startsWith('image/') && kind === 'photo') {
    const img = await createImageBitmap(file).catch(() => { throw new Error('Berkas ini bukan gambar yang bisa dibaca.'); }), k = Math.min(1, 2000 / Math.max(img.width, img.height));
    [blob] = await scaled(img, Math.round(img.width * k), Math.round(img.height * k), .82); name = name.replace(/\.[^.]+$/, '.' + ext(blob)); img.close();
  }
  if (blob.size > MAX) throw new Error(`Berkas ${bytes(blob.size)} melebihi batas 50 MB. Kompres dulu sebelum mengunggah.`);
  return put(blob, kind, name, file.name);
}

/** Baca GPS dan arah gimbal dari XMP foto drone DJI. */
export function droneMeta(text) {
  const g = k => { const m = text.match(new RegExp(`drone-dji:${k}(?:="|>)([-+]?[0-9.]+)`)); return m ? +m[1] : null; };
  const lat = g('GpsLatitude'), lng = g('GpsLongitude') ?? g('GpsLongtitude'), ok = lat && lng && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  return { latitude: ok ? lat : null, longitude: ok ? lng : null, altitude_m: g('RelativeAltitude'), heading: g('GimbalYawDegree') };
}
/** Foto drone 14400 px (±60 MB) dikecilkan di browser menjadi HD 8192, SD 4096, dan thumbnail. */
export async function uploadPanorama(file, say = () => {}) {
  check(file, 'panorama');
  say('Membaca foto');
  const head = new TextDecoder('latin1').decode(await file.slice(0, 400000).arrayBuffer()), meta = { ...droneMeta(head), taken: takenDate(head) };
  const img = await createImageBitmap(file).catch(() => { throw new Error('Foto tidak bisa dibuka. Mungkin terlalu besar untuk memori perangkat ini; coba di komputer.'); });
  if (Math.abs(img.width / img.height - 2) > .02) throw new Error(`Ukuran foto ${img.width} × ${img.height}. Panorama 360° harus berasio 2:1.`);
  if (img.width < 2000) throw new Error('Panorama terlalu kecil. Lebar minimal 2000 px.');
  const base = file.name.replace(/\.[^.]+$/, ''), W = Math.min(8192, img.width);
  say('Mengecilkan ukuran');
  const [hd, c] = await scaled(img, W, W / 2, .75); img.close();
  const sd = W > 4096 ? (await scaled(c, 4096, 2048, .75))[0] : null;
  const t = document.createElement('canvas'), k = c.width; t.width = 960; t.height = 600; t.getContext('2d').drawImage(c, k * .36, c.height * .33, k * .28, k * .175, 0, 0, 960, 600);
  const th = await encode(t, .8);
  say(`Mengunggah ${bytes(hd.size + (sd?.size || 0))}`);
  const [panorama_url, panorama_sd_url, thumbnail_url] = await Promise.all([put(hd, 'panorama', `${base}-hd.${ext(hd)}`, file.name + ' (HD)'), sd && put(sd, 'panorama', `${base}-sd.${ext(sd)}`, file.name + ' (SD)'), put(th, 'photo', `${base}-thumb.${ext(th)}`, file.name + ' (thumbnail)')]);
  return { panorama_url, panorama_sd_url: panorama_sd_url || null, thumbnail_url, ...meta };
}
export const preview = m => /^image/.test(m.mime) ? html`<img src="${url(m.url)}" loading="lazy" width="200" height="125" alt="">` : html`<div class="noimg">${icon(/^video/.test(m.mime) ? 'fa-film' : /^audio/.test(m.mime) ? 'fa-volume-high' : /gltf/.test(m.mime) ? 'fa-cube' : 'fa-file-pdf')}</div>`;

/** Dialog memilih berkas yang sudah diunggah. */
export const pickMedia = kinds => new Promise(async (res, rej) => {
  let picked = null, rows;
  try { rows = await run(db.from('media_assets').select('*').in('kind', kinds).order('created_at', { ascending: false }).limit(200)); } catch (e) { return rej(e); }
  const d = modal(html`<h2>Pilih dari Media Library</h2><div class="media-grid">${rows.length ? rows.map(m => html`<button type="button" data-u="${m.url}">${preview(m)}<span>${m.title}</span></button>`) : html`<p class="empty">Belum ada berkas jenis ini. Tutup jendela ini lalu tekan Unggah.</p>`}</div>`, { cls: 'wide', onClose: () => res(picked) });
  on(d, 'click', '[data-u]', (e, t) => { picked = t.dataset.u; d.close(); });
});
