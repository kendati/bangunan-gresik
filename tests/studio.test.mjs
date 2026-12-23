import test from 'node:test';
import assert from 'node:assert/strict';
import { placeFlat, focal } from '../src/viewer/flat.js';
import { videoEmbed } from '../src/lib/video.js';

const M = { // matriks CSS 3 × 3 dan geseran, cukup untuk memproyeksikan titik pusat benda
  rotateY: a => p => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)],
  rotateX: a => p => [p[0], p[1] * Math.cos(a) - p[2] * Math.sin(a), p[1] * Math.sin(a) + p[2] * Math.cos(a)]
};
const apply = (t, p) => [...t.matchAll(/(\w+)\(([^)]*)\)/g)].reverse().reduce((q, [, f, a]) => { const n = a.split(',').map(parseFloat); return f === 'translate3d' ? q.map((v, i) => v + n[i]) : f === 'translateZ' ? [q[0], q[1], q[2] + n[0]] : M[f](n[0] * Math.PI / 180)(q); }, p);
test('benda di lantai dan dinding tampil tepat di arah hotspotnya', () => {
  for (const mode of ['lantai', 'dinding']) for (const [pitch, yaw] of [[-30, 20], [-80, -150], [-12, 175], [25, 90], [-90, 0]]) {
    const [x, y, z] = apply(placeFlat({ pitch, yaw, style: { mode } }), [0, 0, 0]), near = (a, b) => assert.ok(Math.abs(a - b) < .01, `${mode} ${pitch},${yaw}: ${a} ≠ ${b}`);
    near(Math.atan2(-y, Math.hypot(x, z)) * 180 / Math.PI, pitch); if (pitch > -90) near(Math.atan2(x, -z) * 180 / Math.PI, yaw);
  }
  assert.ok(Math.abs(focal(90, 1000) - 500) < 1e-6);
});
test('link YouTube dan Vimeo menjadi alamat pemutar', () => {
  for (const u of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3', 'https://youtu.be/dQw4w9WgXcQ', 'https://youtube.com/shorts/dQw4w9WgXcQ']) assert.match(videoEmbed(u), /^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/);
  assert.match(videoEmbed('https://vimeo.com/76979871'), /player\.vimeo\.com\/video\/76979871/);
  for (const u of ['https://x.test/a.mp4', 'https://youtube.com.evil.id/watch?v=dQw4w9WgXcQ', 'bukan url', null]) assert.equal(videoEmbed(u), null);
});
