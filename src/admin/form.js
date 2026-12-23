import { $, html, render, modal, busy, on, toast, icon } from '../lib/dom.js';
import { upload, accept, pickMedia } from './media.js';

/** Bidang: {k, label, type, opts, hint, req, min, max, kind, show}. */
const input = (f, v) => {
  const a = html`name="${f.k}" ${f.req ? 'required' : ''}`, val = v ?? f.def ?? '';
  switch (f.type) {
    case 'textarea': return html`<textarea ${a} rows="${f.rows || 4}" maxlength="${f.max || 5000}">${val}</textarea>`;
    case 'lines': return html`<textarea ${a} rows="${f.rows || 5}">${(val || []).join('\n')}</textarea>`;
    case 'table': return html`<textarea ${a} rows="${f.rows || 4}" spellcheck="false">${(val || []).map(r => f.cols.map(c => r[c] ?? '').join(' | ')).join('\n')}</textarea>`;
    case 'select': return html`<select ${a}>${f.opts.map(([o, t]) => html`<option value="${o}" ${String(o) === String(val) ? 'selected' : ''}>${t}</option>`)}</select>`;
    case 'number': return html`<input ${a} type="number" step="${f.step || 'any'}" ${f.min != null ? html`min="${f.min}"` : ''} ${f.max != null ? html`max="${f.max}"` : ''} value="${val}">`;
    case 'media': return html`<div class="media-in"><input ${a} value="${val}" placeholder="https://… atau unggah" spellcheck="false"><button type="button" class="btn small" data-up="${f.k}">Unggah</button><button type="button" class="btn small" data-lib="${f.k}">Pilih</button></div>`;
    case 'color': return html`<span class="color-in"><input type="checkbox" data-con ${val ? 'checked' : ''} aria-label="Pakai warna sendiri untuk ${f.label}"><input ${a} type="color" value="${val || f.base || '#12336e'}"></span>`;
    case 'range': return html`<span class="range-in"><input ${a} type="range" min="${f.min}" max="${f.max}" step="${f.step || 1}" value="${val}"><output>${val}${f.unit}</output></span>`;
    default: return html`<input ${a} type="${f.type || 'text'}" maxlength="${f.max || 500}" value="${val}">`;
  }
};
export const fieldsHtml = (fs, v = {}) => fs.map(f => f.type === 'check' ? html`<label class="check" data-f="${f.k}"><input type="checkbox" name="${f.k}" ${(v[f.k] ?? f.def) ? 'checked' : ''}> ${f.label}</label>` : f.type === 'html' ? html`<div data-f="${f.k}">${f.html}</div>`
  : html`<label class="field" data-f="${f.k}"><span>${f.label}</span>${input(f, v[f.k])}${f.hint && html`<small>${f.hint}</small>`}</label>`);
export function read(form, fs) {
  const o = {};
  for (const f of fs) {
    if (f.type === 'html') continue;
    const el = form.elements[f.k], s = el.value?.trim();
    o[f.k] = f.type === 'check' ? el.checked : f.type === 'color' ? (el.previousElementSibling.checked ? s : null) : f.type === 'range' ? +s : f.type === 'number' ? (s === '' ? f.nul === false ? 0 : null : +s) : f.type === 'lines' ? s.split('\n').map(x => x.trim()).filter(Boolean)
      : f.type === 'table' ? s.split('\n').filter(x => x.trim()).map(r => { const p = r.split('|').map(x => x.trim()); return Object.fromEntries(f.cols.map((c, i) => [c, i === f.cols.length - 1 ? p.slice(i).join('|') : p[i] || ''])); })
      : s === '' && !f.text ? null : s;
  }
  return o;
}
/** Tombol unggah/pilih dan bidang yang muncul sesuai pilihan lain. */
export function wire(form, fs) {
  const by = k => fs.find(f => f.k === k);
  on(form, 'click', '[data-up]', (e, t) => { const f = by(t.dataset.up), i = Object.assign(document.createElement('input'), { type: 'file', accept: (f.kinds || [f.kind]).map(accept).join(',') }); i.onchange = () => i.files[0] && busy(t, async () => { const n = i.files[0].name, e = n.split('.').pop().toLowerCase(), k = (f.kinds || [f.kind]).find(k => accept(k).split(',').includes('.' + e)) || (f.kinds || [f.kind])[0]; form.elements[f.k].value = await upload(i.files[0], k); form.elements[f.k].dispatchEvent(new Event('input', { bubbles: true })); toast('Berkas terunggah.'); }); i.click(); });
  on(form, 'click', '[data-lib]', (e, t) => { const f = by(t.dataset.lib); pickMedia(f.kinds || [f.kind]).then(u => { if (u) { form.elements[f.k].value = u; form.elements[f.k].dispatchEvent(new Event('input', { bubbles: true })); } }, x => toast(x.message, true)); });
  form.addEventListener('input', e => { const t = e.target; if (t.type === 'range' && t.nextElementSibling) t.nextElementSibling.value = t.value + (by(t.name)?.unit || ''); if (t.type === 'color') t.previousElementSibling.checked = true; });
  const vis = () => fs.forEach(f => { if (!f.show) return; const w = $(`[data-f="${f.k}"]`, form), s = f.show(form.elements); w.hidden = !s; w.querySelectorAll('input,select,textarea').forEach(x => { x.disabled = !s; }); });
  form.addEventListener('change', vis); vis();
}
export function formDialog({ title, fields, value = {}, onSave, wide, ready, action = 'Simpan' }) {
  const d = modal(html`<h2>${title}</h2><form><div class="${wide ? 'form-2' : ''}">${fieldsHtml(fields, value)}</div><div class="row end"><button type="button" class="btn" data-close>Batal</button><button class="btn primary" data-save>${action}</button></div></form>`, { cls: wide ? 'wide' : '' }), form = $('form', d);
  let dirty = false; form.addEventListener('input', () => { dirty = true; });
  d.addEventListener('cancel', e => { if (dirty && !confirm('Tutup tanpa menyimpan perubahan?')) e.preventDefault(); });
  d.addEventListener('click', e => { if (e.target === d && dirty) { e.stopImmediatePropagation(); } }, true);
  wire(form, fields); ready?.(form, d);
  form.onsubmit = e => { e.preventDefault(); busy($('[data-save]', d), async () => { await onSave(read(form, fields), form); d.close(); toast('Tersimpan.'); }); };
  return d;
}
