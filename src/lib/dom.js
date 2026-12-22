class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const out = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(out).join('') : v === false || v == null ? '' : esc(v);
/** Template HTML yang selalu meng-escape nilai, kecuali hasil html`` lain. */
export const html = (s, ...v) => new Raw(s.reduce((a, x, i) => a + out(v[i - 1]) + x));
export const render = (el, h) => { el.innerHTML = out(h); return el; };
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const icon = n => html`<i class="fa-solid ${n}" aria-hidden="true"></i>`;
export const on = (root, ev, sel, fn) => root.addEventListener(ev, e => { const t = e.target.closest?.(sel); if (t && root.contains(t)) fn(e, t); });

/** Hanya https atau berkas situs ini, supaya data tidak bisa menyisipkan javascript: atau data:. */
const base = new URL('../../', import.meta.url);
export const url = u => /^https:\/\//i.test(u || '') || u?.startsWith(base.origin + '/') ? u : /^assets\//.test(u || '') ? new URL(u, base).href : '';

export const date = d => new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
export const bytes = n => n > 1048576 ? (n / 1048576).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' MB' : Math.ceil(n / 1024) + ' KB';
export const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const slugify = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

export function toast(msg, bad = false) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); }
  (document.fullscreenElement || document.body).append(t);
  t.textContent = msg; t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.className = ''; }, bad ? 6000 : 3500);
}

/** Modal berbasis <dialog>: fokus terkunci dan Escape ditangani browser. */
export function modal(content, { cls = '', onClose } = {}) {
  const d = document.createElement('dialog');
  d.className = 'modal ' + cls;
  render(d, html`<button class="icon-btn modal-x" data-close aria-label="Tutup">${icon('fa-xmark')}</button><div class="modal-body">${content}</div>`);
  (document.fullscreenElement || document.body).append(d);
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  d.addEventListener('close', () => { d.remove(); onClose?.(); });
  d.showModal();
  return d;
}
export const confirmBox = (title, text, action = 'Hapus') => new Promise(res => {
  let ok = false;
  const d = modal(html`<h2>${title}</h2><p>${text}</p><div class="row end"><button class="btn" data-close>Batal</button><button class="btn danger" data-ok>${action}</button></div>`, { cls: 'small', onClose: () => res(ok) });
  $('[data-ok]', d).onclick = () => { ok = true; d.close(); };
});
/** Jalankan aksi async dari tombol: cegah klik ganda dan tampilkan galat. */
export async function busy(btn, fn) {
  if (btn?.disabled) return;
  if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
  try { return await fn(); } catch (e) { console.error(e); toast(e.message || 'Terjadi kesalahan. Coba lagi.', true); } finally { if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); } }
}
export const stars = n => html`<span class="stars" role="img" aria-label="${n} dari 5 bintang">${[1, 2, 3, 4, 5].map(i => html`<i class="fa-${i <= Math.round(n) ? 'solid' : 'regular'} fa-star" aria-hidden="true"></i>`)}</span>`;
