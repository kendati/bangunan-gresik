import '../lib/fresh.js';
import { $, html, render, icon, busy, toast, on } from '../lib/dom.js';
import { db, run } from '../services/api.js';
import { useKendati, openKendati } from './kendati.js';

const NAV = [['Moderasi', [['', 'Ringkasan', 'fa-gauge', () => import('./views/overview.js')], ['kenangan', 'Komentar dan kenangan', 'fa-heart', () => import('./views/comments.js')], ['ulasan', 'Rating dan ulasan', 'fa-star', () => import('./views/ratings.js')]]],
  ['Konten', [['bangunan', 'Bangunan', 'fa-building', () => import('./views/buildings.js')], ['scene', 'Panorama dan scene', 'fa-street-view', () => import('./views/scenes.js')], ['hotspot', 'Hotspot Studio', 'fa-location-crosshairs', () => import('./views/hotspots.js')], ['tur', 'Pengaturan tur', 'fa-route', () => import('./views/tours.js')], ['peta', 'Peta dan koordinat', 'fa-map-location-dot', () => import('./views/coords.js')], ['kategori', 'Kategori', 'fa-tags', () => import('./views/categories.js')], ['media', 'Media Library', 'fa-photo-film', () => import('./views/library.js')]]],
  ['Situs', [['dckpkp', 'Profil DCKPKP', 'fa-landmark', () => import('./views/settings.js'), 1], ['pengaturan', 'Pengaturan website', 'fa-sliders', () => import('./views/settings.js'), 1], ['pengguna', 'Pengguna', 'fa-users', () => import('./views/users.js'), 1], ['audit', 'Audit log', 'fa-clock-rotate-left', () => import('./views/audit.js'), 1]]]];
const app = $('#app');
let me, cleanup, seq = 0, recovering = false;

const site = new URL('../../', import.meta.url).href;
function login(msg) {
  render(app, html`<main class="login"><form><img src="${site}assets/logo/jesika.webp" width="260" height="140" alt="JESIKA, Jelajah Gresik Asyik"><h1>Studio JESIKA</h1>${msg && html`<p class="alert">${msg}</p>`}<button type="button" class="btn primary" data-g>Masuk dengan Google</button><p class="muted">Memakai login KENDATI. Hanya untuk email pengelola.</p><label class="field">Email<input type="email" name="email" required autocomplete="username"></label><label class="field">Kata sandi<input type="password" name="password" required autocomplete="current-password"></label>
    <button class="btn" data-m>Masuk</button><button type="button" class="link" data-r>Lupa kata sandi</button><a href="${site}">Kembali ke situs</a></form></main>`);
  const f = $('form', app);
  f.onsubmit = e => { e.preventDefault(); busy($('[data-m]', f), async () => { const { error } = await db.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value }); if (error) throw new Error(error.code === 'invalid_credentials' ? 'Email atau kata sandi tidak cocok.' : error.code === 'email_not_confirmed' ? 'Email belum dikonfirmasi. Buka tautan di kotak masuk Anda.' : 'Belum bisa masuk. Coba lagi sebentar.'); await start(); }); };
  $('[data-g]', f).onclick = e => busy(e.currentTarget, async () => { localStorage.removeItem('jesikaKeluar'); if ((await useKendati(db))?.ok) return start(); await openKendati(); });
  $('[data-r]', f).onclick = e => { if (!f.email.reportValidity()) return; busy(e.currentTarget, async () => { const { error } = await db.auth.resetPasswordForEmail(f.email.value.trim(), { redirectTo: location.href.split('#')[0] }); if (error) throw new Error('Email pemulihan belum terkirim. Coba lagi nanti.'); toast('Jika email terdaftar, tautan pemulihan sudah dikirim.'); }); };
}
function newPassword() {
  render(app, html`<main class="login"><form><h1>Buat kata sandi baru</h1><label class="field">Kata sandi baru<input type="password" name="p" required minlength="10" autocomplete="new-password"><small>Minimal 10 karakter.</small></label><button class="btn primary">Simpan kata sandi</button>${me && html`<button type="button" class="link" data-b>Batal</button>`}</form></main>`);
  const f = $('form', app); if (me) $('[data-b]', f).onclick = start; f.onsubmit = e => { e.preventDefault(); busy($('.primary', f), async () => { const { error } = await db.auth.updateUser({ password: f.p.value }); if (error) throw new Error('Kata sandi ditolak: ' + error.message); recovering = false; location.hash = ''; await start(); toast('Kata sandi tersimpan.'); }); };
}
async function start() {
  let { data } = await db.auth.getUser();
  if (!data?.user && !localStorage.getItem('jesikaKeluar')) {
    const k = await useKendati(db);
    if (k?.email) return login(`Akun ${k.email} bukan pengelola JESIKA. Pilih akun Google lain.`);
    if (k?.ok) ({ data } = await db.auth.getUser());
  }
  if (!data?.user) return login();
  if (recovering) return newPassword();
  me = await run(db.from('profiles').select('*').eq('id', data.user.id).single());
  if (!['admin', 'editor'].includes(me.role)) {
    render(app, html`<main class="login"><div><h1>Akses belum diberikan</h1><p>Akun ${me.email} sudah terdaftar, tetapi belum punya peran editor atau admin. Minta admin membukanya di menu Pengguna.</p><button class="btn" data-out>Keluar</button></div></main>`);
    $('[data-out]', app).onclick = out; return;
  }
  render(app, html`<div class="studio"><aside class="rail" id="rail"><a class="brand" href="#/"><img src="${site}assets/logo/ikon.png" width="38" height="38" alt=""><span>Studio</span></a><nav aria-label="Menu admin">${NAV.map(([g, items]) => { const v = items.filter(i => !i[4] || me.role === 'admin'); return v.length ? html`<h2>${g}</h2>${v.map(([k, t, ic]) => html`<a href="#/${k}" data-k="${k}">${icon(ic)}<span>${t}</span></a>`)}` : ''; })}</nav>
    <div class="who"><strong>${me.display_name || me.email}</strong><span>${me.role}</span><div class="row"><a class="btn small" href="${site}" target="_blank">Lihat situs</a><button class="btn small" data-out>Keluar</button><button class="btn small" data-p>Atur kata sandi</button></div></div></aside><div class="work"><button class="icon-btn menu" aria-expanded="false" aria-controls="rail" aria-label="Menu">${icon('fa-bars')}</button><main id="view" tabindex="-1"></main></div></div>`);
  $('[data-out]', app).onclick = out; $('[data-p]', app).onclick = newPassword;
  const menu = $('.menu', app), rail = $('#rail', app), tog = o => { rail.classList.toggle('open', o); menu.setAttribute('aria-expanded', o); };
  menu.onclick = () => tog(!rail.classList.contains('open')); on(rail, 'click', 'a', () => tog(false)); rail.onkeydown = e => { if (e.key === 'Escape') { tog(false); menu.focus(); } };
  route();
}
// Tanpa penanda ini, sesi KENDATI langsung memasukkan pengguna lagi setelah menekan Keluar.
async function out() { localStorage.setItem('jesikaKeluar', 1); await db.auth.signOut(); location.reload(); }
async function route() {
  const view = $('#view'); if (!view) return;
  const my = ++seq, [k, qs] = location.hash.replace(/^#\/?/, '').split('?'), it = NAV.flatMap(g => g[1]).find(i => i[0] === k && (!i[4] || me.role === 'admin'));
  cleanup?.(); cleanup = null;
  document.querySelectorAll('#rail [data-k]').forEach(a => a.dataset.k === k ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (!it) return render(view, html`<h1>Menu tidak ditemukan</h1><p>Pilih menu di samping.</p>`);
  render(view, html`<h1>${it[1]}</h1><div class="skel block" role="status" aria-label="Memuat"></div>`);
  document.title = `${it[1]} | Studio JESIKA`;
  // Setiap tampilan mendapat kontainer baru supaya pendengar kejadian lama ikut terbuang.
  const box = document.createElement('div');
  try { const m = await it[3](), end = await m.default(box, { me, key: k, title: it[1], qs: new URLSearchParams(qs), again: route }); if (my !== seq) return end?.(); cleanup = end; view.replaceChildren(box); box.dispatchEvent(new Event('shown')); }
  catch (e) { console.error(e); if (my === seq) { render(view, html`<h1>${it[1]}</h1><p class="alert">${e.message}</p><button class="btn">Coba lagi</button>`); $('button', view).onclick = route; } }
}
addEventListener('hashchange', route);
db.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') { recovering = true; newPassword(); } if (ev === 'SIGNED_OUT' && me) location.reload(); });
start().catch(e => login(e.message));
