import * as T from '../../vendor/three.min.js';
import { CELL, MX, MZ, toXZ, toLL, tileAt, tileCorner, inside } from './geo.js';

T.ColorManagement.enabled = false; // warna dipakai apa adanya, sama dengan foto dan citra satelit
const DATA = new URL('../../assets/dunia/', import.meta.url), CELL_X = CELL * MX, CELL_Z = CELL * MZ;
const WALLS = [0xf1ece1, 0xe8dfcf, 0xdfe6e6, 0xf3e3c8, 0xd9e2d0, 0xeed9cf, 0xd6d9e2].map(c => new T.Color(c)), ROOFS = [0xb5532f, 0xa84a2b, 0xc0653c, 0x9b4a34, 0xb86a48].map(c => new T.Color(c)), FLAT = [0x9aa0a6, 0xb4b2ab, 0x8c98a4].map(c => new T.Color(c));

/** Tekstur dinding sederhana: satu jendela per 3,2 m. */
function windows() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#d6d2ca'; g.fillRect(0, 60, 64, 4); g.fillStyle = '#c9c4ba'; g.fillRect(17, 15, 30, 30); g.fillStyle = '#4d6173'; g.fillRect(20, 18, 11, 24); g.fillRect(33, 18, 11, 24);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
}

/** Tanah dari citra satelit serta bangunan dan jalan dari peta. Hanya bagian di sekitar pemain yang dimuat. */
export function city(scene) {
  const wallMat = new T.MeshLambertMaterial({ vertexColors: true, map: windows(), side: T.DoubleSide }), roofMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), roadMat = new T.MeshBasicMaterial({ color: 0x6d6f72, depthWrite: false, depthTest: false, side: T.DoubleSide });
  const cells = new Map(), tiles = new Map(), dead = { v: false };
  let have = null, busy = 0, tick = 0;
  fetch(new URL('index.json', DATA)).then(r => r.json()).then(d => { have = new Set(d.cells); tick = 0; }).catch(e => { console.warn('Data bangunan tidak dimuat', e); have = new Set(); });

  const mesh = (pos, col, uv, mat) => {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (col) g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals(); return new T.Mesh(g, mat);
  };
  function build(d, ox, oz) {
    const W = [], WC = [], WU = [], R = [], RC = [], S = [], solid = [];
    d.b.forEach(([h10, ...q], k) => {
      const p = q.map((v, i) => i % 2 ? -v / 10 : v / 10), n = p.length / 2, seed = Math.abs(q[0] * 7 + q[1] * 13 + k);
      if (n < 3) return;
      let area = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; } area = Math.abs(area / 2);
      // Kebanyakan bangunan di peta tidak punya data tinggi, jadi diperkirakan dari luasnya.
      const h = h10 / 10 || (area < 160 ? 3.4 + seed % 5 * .25 : area < 700 ? 5 + seed % 3 : 8), wall = WALLS[seed % WALLS.length], hip = n === 4 && area < 900, roof = hip ? ROOFS[seed % ROOFS.length] : FLAT[seed % FLAT.length];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, ax = p[i * 2], az = p[i * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1], u = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 3.2)), v = Math.max(1, Math.round(h / 3.4));
        W.push(ax, 0, az, bx, 0, bz, bx, h, bz, ax, 0, az, bx, h, bz, ax, h, az); WU.push(0, 0, u, 0, u, v, 0, 0, u, v, 0, v);
        for (let c = 0; c < 6; c++) WC.push(wall.r, wall.g, wall.b);
      }
      const at = i => [p[i * 2], p[i * 2 + 1]], tri = (...v) => { R.push(...v); for (let c = 0; c < 3; c++) RC.push(roof.r, roof.g, roof.b); };
      if (hip) { // atap limasan dengan bubungan sejajar sisi panjang
        const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), s = len(at(0), at(1)) >= len(at(1), at(2)) ? 0 : 1, [a, b, c, e] = [0, 1, 2, 3].map(i => at((i + s) % 4));
        const m1 = [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2], m2 = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], L = len(m1, m2), w = len(a, e), t = Math.min(.5, w / 2 / (L || 1)), y = h + Math.min(4, w * .28);
        const r1 = [m1[0] + (m2[0] - m1[0]) * t, m1[1] + (m2[1] - m1[1]) * t], r2 = [m2[0] + (m1[0] - m2[0]) * t, m2[1] + (m1[1] - m2[1]) * t], V = (q, y) => [q[0], y, q[1]];
        tri(...V(a, h), ...V(b, h), ...V(r2, y)); tri(...V(a, h), ...V(r2, y), ...V(r1, y)); tri(...V(c, h), ...V(e, h), ...V(r1, y)); tri(...V(c, h), ...V(r1, y), ...V(r2, y)); tri(...V(b, h), ...V(c, h), ...V(r2, y)); tri(...V(e, h), ...V(a, h), ...V(r1, y));
      } else T.ShapeUtils.triangulateShape(Array.from({ length: n }, (_, i) => new T.Vector2(...at(i))), []).forEach(f => tri(...f.flatMap(i => [p[i * 2], h, p[i * 2 + 1]])));
      const xs = p.filter((_, i) => !(i % 2)), zs = p.filter((_, i) => i % 2);
      solid.push({ p, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] });
    });
    d.r.forEach(([w10, ...q]) => {
      const p = q.map((v, i) => i % 2 ? -v / 10 : v / 10), w = w10 / 20;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const [ax, az, bx, bz] = p.slice(i, i + 4), l = Math.hypot(bx - ax, bz - az) || 1, ex = (bx - ax) / l * w * .5, ez = (bz - az) / l * w * .5, nx = -(bz - az) / l * w, nz = (bx - ax) / l * w;
        S.push(ax - ex + nx, 0, az - ez + nz, bx + ex + nx, 0, bz + ez + nz, bx + ex - nx, 0, bz + ez - nz, ax - ex + nx, 0, az - ez + nz, bx + ex - nx, 0, bz + ez - nz, ax - ex - nx, 0, az - ez - nz);
      }
    });
    const g = new T.Group(); g.position.set(ox, 0, oz);
    if (W.length) g.add(mesh(W, WC, WU, wallMat), mesh(R, RC, null, roofMat));
    if (S.length) { const s = mesh(S, null, null, roadMat); s.renderOrder = -1; g.add(s); }
    return { g, solid };
  }
  const drop = g => { scene.remove(g); g.traverse(o => o.geometry?.dispose()); };

  async function cell(k) {
    const c = { g: null, solid: [], ox: 0, oz: 0 }; cells.set(k, c); busy++;
    try {
      const d = await (await fetch(new URL(k + '.json', DATA))).json(); if (dead.v || !cells.has(k)) return;
      const [ix, iy] = k.split('_').map(Number); [c.ox, c.oz] = toXZ(iy * CELL, ix * CELL); Object.assign(c, build(d, c.ox, c.oz)); scene.add(c.g);
    } catch (e) { console.warn('Petak gagal dimuat', k, e); } finally { busy--; }
  }
  // Tingkat ketajaman citra dari jauh ke dekat. Tingkat 19 tidak tersedia di sebagian kecamatan, jadi 18 menjadi cadangannya. Yang halus digambar terakhir; semuanya di bawah bangunan.
  const LEVEL = [[15, 1, -5], [17, 2, -4], [18, 2, -3], [19, 1, -2]];
  function tile(z, x, y, order) {
    const k = `${z}/${x}/${y}`; if (tiles.has(k)) return;
    const [n, w] = tileCorner(x, y, z), [s, e] = tileCorner(x + 1, y + 1, z), [x0, z0] = toXZ(n, w), [x1, z1] = toXZ(s, e);
    const m = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ depthWrite: false, depthTest: false }));
    m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); m.renderOrder = order; tiles.set(k, m);
    const i = new Image(); i.crossOrigin = 'anonymous';
    i.onload = () => { if (tiles.get(k) !== m) return; const t = new T.Texture(i); t.anisotropy = 8; t.needsUpdate = true; m.material.map = t; m.material.needsUpdate = true; scene.add(m); };
    i.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}?blankTile=false`; // tanpa citra setajam itu, server menjawab 404 dan tingkat di bawahnya yang tampak
  }
  const free = m => { scene.remove(m); m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); };

  return {
    update(x, z, now) {
      if (now < tick) return; tick = now + 400;
      const [lat, lon] = toLL(x, z), want = new Set();
      LEVEL.forEach(([lv, r, order]) => { const [tx, ty] = tileAt(lat, lon, lv); for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { want.add(`${lv}/${tx + i}/${ty + j}`); tile(lv, tx + i, ty + j, order); } });
      tiles.forEach((m, k) => { if (!want.has(k)) { tiles.delete(k); free(m); } });
      if (!have) return;
      const cx = Math.floor(lon / CELL), cy = Math.floor(lat / CELL), near = [];
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) near.push([`${cx + i}_${cy + j}`, Math.abs(i) + Math.abs(j)]);
      near.sort((a, b) => a[1] - b[1]).forEach(([k]) => { if (busy < 2 && have.has(k) && !cells.has(k)) cell(k); });
      cells.forEach((c, k) => { const [i, j] = k.split('_').map(Number); if (Math.max(Math.abs(i - cx), Math.abs(j - cy)) > 2) { cells.delete(k); if (c.g) drop(c.g); } });
    },
    /** Apakah titik ini berada di dalam bangunan? */
    blocked(x, z) {
      for (const c of cells.values()) {
        const lx = x - c.ox, lz = z - c.oz; if (!c.g || lx < -200 || lx > CELL_X + 200 || lz > 200 || lz < -CELL_Z - 200) continue;
        for (const s of c.solid) if (lx > s.box[0] && lx < s.box[2] && lz > s.box[1] && lz < s.box[3] && inside(s.p, lx, lz)) return true;
      }
      return false;
    },
    dispose() { dead.v = true; cells.forEach(c => c.g && drop(c.g)); tiles.forEach(free); wallMat.map.dispose(); [wallMat, roofMat, roadMat].forEach(m => m.dispose()); }
  };
}
