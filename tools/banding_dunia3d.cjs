// Gambar berdampingan foto 360 (kiri) dan Dunia 3D (kanan) dari posisi, tinggi, dan arah yang sama.
// python3 -m http.server 5173 &  lalu: node tools/banding_dunia3d.cjs <slug> <folder hasil> [scene,scene] [mutu]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [, , slug, out = '.', only = '', mutu = '1'] = process.argv, s = JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/data/seed.json'))), b = s.buildings.find(q => q.slug === slug);
  const shots = s.scenes.filter(q => q.building_id === b.id && q.panorama_url && q.latitude != null && (!only || only.split(',').includes(q.slug)));
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await br.newPage({ viewport: { width: 800, height: 500 } });
  p.on('pageerror', e => console.log('GALAT', e.message)); await p.addInitScript(() => { let s = 5; Math.random = () => { s = s * 16807 % 2147483647; return s / 2147483647; }; });
  await p.goto(`http://localhost:5173/index.html#/dunia3d/${slug}?beku=1&mutu=${mutu}`); await p.waitForFunction(() => document.querySelector('#d3')?.dataset.siap, null, { timeout: 110000 });
  await p.addStyleTag({ content: '#d3>*:not(canvas){display:none!important}' });
  for (const q of shots) {
    const x = (q.longitude - b.longitude) * 111320 * Math.cos(b.latitude * Math.PI / 180), z = (b.latitude - q.latitude) * 110574, h = Math.max(1.4, q.altitude_m || 1.6), pitch = h > 100 ? -40 : h > 30 ? -28 : h > 9 ? -14 : -5;
    await p.evaluate(async u => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = 4096; c.height = 2048; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, 4096, 2048); window.PANO = g.getImageData(0, 0, 4096, 2048).data; const s = window.LEMBAR = document.createElement('canvas'); s.width = 1600; s.height = 2000; }, '/' + q.panorama_url);
    for (const [k, yaw] of [0, 90, 180, 270].entries()) await p.evaluate(async ({ x, z, h, yaw, pitch, head, k, nama }) => {
      const A = document.querySelector('#d3').api, R = Math.PI / 180, a = yaw * R, f = pitch * R, FOV = 60; A.sudut(x, h, z, a, f, FOV); const S = window.LEMBAR.getContext('2d'); S.drawImage(A.renderer.domElement, 800, k * 500, 800, 500);
      const w = 800, H = 500, F = H / 2 / Math.tan(FOV * R / 2), im = S.createImageData(w, H), D = window.PANO; for (let j = 0; j < H; j++) for (let i = 0; i < w; i++) { const X = i - w / 2, Y = H / 2 - j, dy = Y * Math.cos(f) + F * Math.sin(f), dz = F * Math.cos(f) - Y * Math.sin(f), lon = Math.atan2(X, dz) + a - head * R, lat = Math.atan2(dy, Math.hypot(X, dz)), u = ((lon / (2 * Math.PI) + .5) % 1 + 1) % 1 * 4096 | 0, v = Math.min(2047, (.5 - lat / Math.PI) * 2048 | 0), o = (v * 4096 + u) * 4, t = (j * w + i) * 4; im.data[t] = D[o]; im.data[t + 1] = D[o + 1]; im.data[t + 2] = D[o + 2]; im.data[t + 3] = 255; }
      S.putImageData(im, 0, k * 500); S.fillStyle = '#0a1838'; S.fillRect(0, k * 500, 430, 34); S.fillRect(800, k * 500, 120, 34); S.fillStyle = '#ffc81e'; S.font = 'bold 20px sans-serif'; S.fillText(`Foto: ${nama}, ${['utara', 'timur', 'selatan', 'barat'][k]}`, 10, k * 500 + 24); S.fillText('3D', 810, k * 500 + 24);
    }, { x, z, h, yaw, pitch, head: q.heading || 0, k, nama: q.slug });
    fs.writeFileSync(path.join(out, `${slug}-${q.slug}.jpg`), Buffer.from((await p.evaluate(() => window.LEMBAR.toDataURL('image/jpeg', .86))).split(',')[1], 'base64')); console.log(q.slug, x.toFixed(1), z.toFixed(1), h);
  }
  await br.close();
})();
