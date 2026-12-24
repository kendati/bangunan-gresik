// GitHub Pages menyuruh browser menyimpan berkas 10 menit. Di sini halaman, kode, gaya, dan data situs selalu ditanyakan ulang ke server, jadi pembaruan langsung terlihat.
// Berkas yang tidak berubah dijawab 304 tanpa diunduh lagi. Foto dan alamat luar tidak lewat sini.
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin || !(q.mode === 'navigate' || /\.(js|css|json)$/.test(u.pathname))) return;
  e.respondWith(fetch(q, { cache: 'no-cache' }).then(fresh, () => fetch(q)));
});
/** Tanpa ini browser masih memakai salinan di memorinya selama 10 menit dan tidak bertanya ke sini. */
function fresh(r) {
  if (r.type !== 'basic' || r.status !== 200) return r;
  const headers = new Headers(r.headers);
  headers.set('cache-control', 'no-cache');
  return new Response(r.body, { status: 200, headers });
}
