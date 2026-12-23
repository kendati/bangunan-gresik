import { $, html, render, url, on, busy, toast, confirmBox } from '../../lib/dom.js';
import { all, patch } from '../data.js';
import { fieldsHtml, read, wire } from '../form.js';

const on_ = k => f => f[k].checked;
const F = [{ k: 'audio', label: 'Musik latar', type: 'media', kind: 'audio', hint: 'MP3, WAV, OGG, atau M4A. Pakai musik yang boleh disiarkan. Pengunjung bisa mematikannya.' }, { k: 'volume', label: 'Volume musik', type: 'range', min: 5, max: 100, def: 40, unit: '%' },
  { k: 'intro', label: 'Tampilkan layar pembuka', type: 'check' }, { k: 'intro_title', label: 'Judul pembuka', max: 120, hint: 'Kosongkan untuk memakai nama lokasi.', show: on_('intro') }, { k: 'intro_text', label: 'Teks pembuka', type: 'textarea', max: 600, rows: 3, show: on_('intro') },
  { k: 'walk', label: 'Pertahankan arah saat pindah titik', type: 'check' }, { k: 'rotate', label: 'Putar otomatis saat dibuka', type: 'select', opts: [['', 'Tidak'], ['1', 'Pelan'], ['2', 'Sedang'], ['4', 'Cepat']] }, { k: 'play', label: 'Pindah titik otomatis (detik)', type: 'number', min: 4, max: 300, step: 1, hint: 'Kosongkan untuk mematikan. Berhenti saat pengunjung menyentuh layar.' },
  { k: 'nadir', label: 'Logo penutup kaki tripod', type: 'media', kinds: ['logo', 'photo'], hint: 'Rebah di titik paling bawah semua foto.' }, { k: 'nadir_size', label: 'Ukuran logo', type: 'range', min: 20, max: 300, def: 60, unit: '%' },
  { k: 'unlisted', label: 'Tidak terdaftar: hanya terbuka lewat tautan', type: 'check' }];
const PLAN = [{ k: 'plan_url', label: 'Gambar denah', type: 'media', kind: 'photo' }, { k: 'plan_north', label: 'Arah kompas sisi atas denah (derajat)', type: 'number', min: 0, max: 360, def: 0, hint: '0 bila utara di atas, 90 bila timur di atas.' }];

export default async function (el, { title, qs }) {
  const [bs, scenes] = await Promise.all([all('buildings'), all('scenes')]);
  if (!bs.length) { render(el, html`<h1>${title}</h1><p class="empty">Belum ada bangunan. Tambahkan bangunan dulu.</p>`); return; }
  let b = bs.find(x => x.id === qs.get('b')) || bs[0], dirty = false, points = [];
  render(el, html`<h1>${title}</h1><label class="field pickb">Bangunan<select id="tb">${bs.map(x => html`<option value="${x.id}">${x.name}</option>`)}</select></label><div id="tv"></div>`);
  const pick = $('#tb', el);
  function show() {
    const t = b.tour || {}, own = scenes.filter(s => s.building_id === b.id); points = (t.plan?.points || []).filter(p => own.some(s => s.id === p.scene)); dirty = false; pick.value = b.id;
    const box = render($('#tv', el), html`<form class="set" id="tf">${fieldsHtml(F, t)}<h2>Denah interaktif</h2><p>Pilih gambar denah, pilih titik, lalu klik letaknya di gambar.</p>${fieldsHtml(PLAN, { plan_url: t.plan?.url, plan_north: t.plan?.north })}<div id="pe"></div><button class="btn primary" data-save>Simpan pengaturan tur</button></form>
      <section class="set"><h2>Bagikan dan sematkan</h2>${own.length ? html`<form id="sf"><label class="field">Mulai dari titik<select name="s">${own.map(s => html`<option value="${s.slug}">${s.title}${s.status !== 'published' ? ' (belum terbit)' : ''}</option>`)}</select></label><label class="check"><input type="checkbox" name="putar"> Putar otomatis</label><label class="check"><input type="checkbox" name="polos"> Sembunyikan tombol dan judul</label><label class="check"><input type="checkbox" name="hening"> Tanpa musik</label><label class="field">Pindah titik otomatis (detik)<input type="number" name="auto" min="4" max="300" placeholder="Mati"></label>
        <label class="field">Kode untuk situs lain<textarea name="code" rows="4" readonly spellcheck="false"></textarea></label><div class="row"><button type="button" class="btn" data-code>Salin kode</button><button type="button" class="btn" data-link>Salin tautan</button><a class="btn" id="try" target="_blank" rel="noopener">Buka pratinjau</a></div></form>` : html`<p class="empty">Lokasi ini belum punya panorama.</p>`}</section>`);
    const f = $('#tf', box), E = f.elements; wire(f, [...F, ...PLAN]);
    // ---- denah
    let sel = own.find(s => !points.some(p => p.scene === s.id))?.id || own[0]?.id;
    const plan = () => { const u = url(E.plan_url.value.trim()); render($('#pe', f), !u || !own.length ? '' : html`<div class="plan-edit"><div class="plan-img"><img src="${u}" alt="Denah ${b.name}">${points.map(p => html`<span class="plan-dot" style="left:${+p.x}%;top:${+p.y}%" ${p.scene === sel ? html`aria-current="true"` : ''} title="${own.find(s => s.id === p.scene).title}"></span>`)}</div><ul class="hs-list">${own.map(s => { const has = points.some(p => p.scene === s.id); return html`<li><button type="button" data-ps="${s.id}" ${s.id === sel ? html`aria-current="true"` : ''}><span>${s.title} <small>${has ? '(terpasang)' : ''}</small></span></button>${has ? html`<button type="button" class="link" data-px="${s.id}">Lepas</button>` : ''}</li>`; })}</ul></div>`); };
    plan(); E.plan_url.addEventListener('input', plan);
    on(f, 'click', '[data-ps]', (e, x) => { sel = x.dataset.ps; plan(); }); on(f, 'click', '[data-px]', (e, x) => { points = points.filter(p => p.scene !== x.dataset.px); sel = x.dataset.px; dirty = true; plan(); });
    on(f, 'click', '.plan-img', (e, x) => { const r = $('img', x).getBoundingClientRect(), at = { scene: sel, x: +((e.clientX - r.left) / r.width * 100).toFixed(2), y: +((e.clientY - r.top) / r.height * 100).toFixed(2) }; points = [...points.filter(p => p.scene !== sel), at]; sel = own.find(s => !points.some(p => p.scene === s.id))?.id || sel; dirty = true; plan(); });
    f.addEventListener('input', () => { dirty = true; });
    f.onsubmit = e => { e.preventDefault(); busy($('[data-save]', f), async () => {
      const v = read(f, F), p = read(f, PLAN), tour = {};
      for (const [k, x] of Object.entries(v)) if (x !== null && x !== false && x !== '') tour[k] = k === 'rotate' ? +x : x;
      if (!tour.audio) delete tour.volume; if (!tour.nadir) delete tour.nadir_size;
      if (p.plan_url) tour.plan = { url: p.plan_url, north: p.plan_north || 0, points };
      await patch('buildings', b.id, { tour }); b.tour = tour; dirty = false; toast(b.status === 'published' ? 'Tersimpan dan berlaku di situs.' : 'Tersimpan. Terbitkan bangunan ini agar terlihat publik.');
    }); };
    // ---- sematan
    const g = $('#sf', box); if (!g) return;
    const link = full => { const q = new URLSearchParams(); if (full) q.set('embed', 1); if (g.putar.checked) q.set('putar', 1); if (g.polos.checked) q.set('ui', 0); if (g.hening.checked) q.set('musik', 0); if (+g.auto.value >= 4) q.set('auto', g.auto.value); return new URL(`../../../#/tur/${b.slug}/${g.s.value}${full ? '?' + q : ''}`, import.meta.url).href; };
    const code = () => { g.code.value = String(html`<iframe src="${link(true)}" title="${b.name}, JESIKA" width="100%" height="560" style="border:0" allow="fullscreen; gyroscope; accelerometer; autoplay" allowfullscreen></iframe>`).replace(/&#38;/g, '&amp;'); $('#try', g).href = link(true); };
    const copy = async (s, m) => { try { await navigator.clipboard.writeText(s); toast(m); } catch { g.code.select(); toast('Salin teks yang disorot.', true); } };
    code(); g.addEventListener('input', e => { if (e.target !== g.code) code(); }); g.onsubmit = e => e.preventDefault();
    $('[data-code]', g).onclick = () => copy(g.code.value, 'Kode disalin.'); $('[data-link]', g).onclick = () => copy(link(false), 'Tautan disalin.');
  }
  pick.onchange = async () => { const n = bs.find(x => x.id === pick.value); if (dirty && !await confirmBox('Buang perubahan?', 'Pengaturan tur ini belum disimpan.', 'Buang')) { pick.value = b.id; return; } b = n; show(); };
  show();
  const guard = e => { if (dirty) e.preventDefault(); }; addEventListener('beforeunload', guard);
  return () => removeEventListener('beforeunload', guard);
}
