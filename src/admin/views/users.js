import { html, render, on, toast, date, confirmBox } from '../../lib/dom.js';
import { all, patch } from '../data.js';
const R = { user: 'Tanpa akses', editor: 'Editor', admin: 'Admin' };
export default async function (el, { title, me, again }) {
  const rows = await all('profiles', 'created_at');
  render(el, html`<h1>${title}</h1><p>Editor mengelola konten dan moderasi. Admin juga mengatur situs, pengguna, dan audit log. Akun baru dibuat di Supabase (Authentication, Users, Add user) atau lewat login Google, lalu perannya diatur di sini.</p><div class="scroll"><table><thead><tr><th>Akun</th><th>Terdaftar</th><th>Peran</th></tr></thead><tbody>${rows.map(u => html`<tr><td><strong>${u.display_name || u.email}</strong>${u.id === me.id && ' (Anda)'}<br><small>${u.email}</small></td><td>${date(u.created_at)}</td><td><select data-u="${u.id}" aria-label="Peran ${u.email}">${Object.entries(R).map(([k, t]) => html`<option value="${k}" ${k === u.role ? 'selected' : ''}>${t}</option>`)}</select></td></tr>`)}</tbody></table></div>`);
  on(el, 'change', '[data-u]', async (e, t) => { const u = rows.find(x => x.id === t.dataset.u); if (await confirmBox('Ubah peran?', `${u.email} menjadi ${R[t.value]}.`, 'Ubah peran')) try { await patch('profiles', u.id, { role: t.value }); toast('Peran diubah.'); } catch (x) { toast(x.message, true); } again(); });
}
