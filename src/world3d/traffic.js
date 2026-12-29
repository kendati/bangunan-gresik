import * as T from '../../vendor/three3d.min.js';
import { SPEC, car, truck, bus, moto, person, decals } from './model.js';
import { random } from './tex.js';
import { FX } from './gfx.js';
const { hypot, min, max, abs, atan2, sin, cos, floor } = Math;
const COLORS = ['#e9ebec', '#e9ebec', '#1b1d21', '#1b1d21', '#b4b8bc', '#6d7277', '#8c1c22', '#24395e', '#c9c4b6', '#5a3b2c'];
// jenis: [peluang, panjang, lebar, laju]
const KIND = { mpv: [22, 4.4, 1.75, 1], suv: [10, 4.8, 1.86, 1], hatch: [10, 3.8, 1.7, 1], sedan: [4, 4.5, 1.78, 1], taksi: [4, 4.4, 1.75, 1], angkot: [6, 3.9, 1.62, .9], boks: [6, 6.1, 2.06, .8], pasir: [4, 6.1, 2.06, .75], bus: [2, 9.6, 2.45, .8], ojol: [14, 1.9, .75, 1.15], matic: [22, 1.9, .75, 1.12] };
const pose = { x: 0, z: 0, yaw: 0 };

/** Jaringan jalan dari data peta: titik di jarak s, dan pilihan ruas berikutnya di persimpangan. */
export function network(d) {
  const E = d.jalan.map(([k, one, w, n, a, b, f], id) => { const p = [], s = [0]; for (let i = 0; i < f.length; i += 2) { p.push([f[i] / 10, f[i + 1] / 10]); if (i) s.push(s.at(-1) + hypot(p.at(-1)[0] - p.at(-2)[0], p.at(-1)[1] - p.at(-2)[1])); } return { id, k, one, w: w / 10, n, a, b, p, s, L: s.at(-1) }; }), at = new Map();
  E.forEach(e => { if (e.k > 5) return; (at.get(e.a) || at.set(e.a, []).get(e.a)).push([e, 1]); if (!e.one) (at.get(e.b) || at.set(e.b, []).get(e.b)).push([e, -1]); });
  const point = (e, dir, s, off, o = pose) => { const t = dir > 0 ? s : e.L - s; let i = 1; while (i < e.s.length - 1 && e.s[i] < t) i++; const a = e.p[i - 1], b = e.p[i], l = e.s[i] - e.s[i - 1] || 1, k = max(0, min(1, (t - e.s[i - 1]) / l)), dx = (b[0] - a[0]) / l * dir, dz = (b[1] - a[1]) / l * dir; o.x = a[0] + (b[0] - a[0]) * k + dz * off; o.z = a[1] + (b[1] - a[1]) * k - dx * off; o.yaw = atan2(dx, -dz); return o; };
  const next = (e, dir, r) => { const n = dir > 0 ? e.b : e.a, all = (at.get(n) || []).filter(([q]) => q !== e); if (!all.length) return e.one ? null : [e, -dir]; const main = all.filter(([q]) => q.k < 4), pool = e.k < 4 && main.length && r() < .93 ? main : all, back = point(e, dir, e.L, 0, {}), fit = pool.map(([q, g]) => { const o = point(q, g, .5, 0, {}); return [q, g, cos(o.yaw - back.yaw)]; }), ok = fit.filter(f => f[2] > -.6); const l = ok.length ? ok : fit; l.sort((a, b) => b[2] - a[2]); return l[r() < .72 ? 0 : r() * l.length | 0]; };
  /** Ruas terdekat dari sebuah titik. main: hanya jalan utama. */
  const nearest = (x, z, main) => { let best = 1e9, o = null; E.forEach(e => { if (e.k > (main ? 3 : 5)) return; for (let i = 1; i < e.p.length; i++) { const [ax, az] = e.p[i - 1], [bx, bz] = e.p[i], l = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = max(0, min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l)), g = hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z); if (g < best) { best = g; o = { e, s: e.s[i - 1] + Math.sqrt(l) * t, d: g }; } } }); return o; };
  return { E, at, point, next, nearest };
}

/** Debu dan percikan lumpur dari foto tembok pada badan kendaraan, paling tebal di bagian bawah. */
const debu = m => { m.onBeforeCompile = s => { s.uniforms.tembok = FX.tembok; s.uniforms.foto = FX.foto; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 bP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nbP = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 bP; uniform sampler2D tembok; uniform float foto; float kusam;').replace('#include <color_fragment>', '#include <color_fragment>\n{ vec3 t = texture2D(tembok, vec2(bP.z * .31 + bP.x * .17, bP.y * .42)).rgb; kusam = foto * clamp(smoothstep(.95, .18, bP.y) * .62 + .1, 0., 1.) * smoothstep(.12, .5, t.g + .12); diffuseColor.rgb = mix(diffuseColor.rgb, t * vec3(.62, .54, .45), kusam); }').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .85, kusam);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - kusam;'); }; m.customProgramCacheKey = () => 'debu'; return m; };
/** Lampu yang benar-benar menyala: rem terang saat mengerem, lampu depan selalu hidup. */
const lampMat = () => { const m = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float rem;').replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= position.z > 0. ? mix(.55, 5.5, rem) : 2.6;'); }; return m; };
const cellMat = (map, nx, ny, o) => { const m = new T.MeshStandardMaterial({ map, ...o }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float nomor;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (vMapUv + vec2(mod(nomor, ${nx}.), ${ny - 1}. - floor(nomor / ${nx}.))) / vec2(${nx}., ${ny}.);`); }; m.customProgramCacheKey = () => 'petak' + nx + ny; return m; };
export const paints = env => { const D = decals(); return { D, cat: debu(new T.MeshStandardMaterial({ roughness: .3, metalness: .3, envMapIntensity: 1.25 })), kolong: new T.MeshBasicMaterial({ map: D.kolong, transparent: true, depthWrite: false, color: '#000', polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -60 }), isi: new T.MeshStandardMaterial({ vertexColors: true, roughness: .62 }), kaca: new T.MeshStandardMaterial({ color: '#07090b', roughness: .05, metalness: .5, envMapIntensity: 1.5 }), helm: new T.MeshStandardMaterial({ vertexColors: true, roughness: .16, envMapIntensity: 1.2 }), boks: debu(new T.MeshStandardMaterial({ color: '#cdd0cf', roughness: .55, metalness: .15 })), lampu: lampMat(), plat: cellMat(D.plat, 4, 8, { roughness: .5 }), gambar: cellMat(D.gambar, 2, 4, { roughness: .55 }), nama: new T.MeshBasicMaterial({ map: D.nama, transparent: true, depthWrite: false, color: '#d8d2c8' }) }; };
const merge = (a, b) => { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const l = [a[k], b[k]].filter(Boolean); l.forEach(g => g.deleteAttribute('swing')); o[k] = l.length > 1 ? T.mergeGeometries(l) : l[0]; } return o; };

/** Versi ringan untuk yang jauh: titik yang berdekatan dilebur, segitiga yang jadi gepeng dibuang. */
const ringkas = (g, cell) => {
  const p = g.attributes.position, col = g.attributes.color, ix = g.index?.array, n = ix ? ix.length : p.count, at = new Map(), sum = [], rep = [], out = [];
  const id = i => { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = [floor(x / cell), floor(y / cell), floor(z / cell), col ? col.getX(i) * 99 + col.getY(i) * 9 | 0 : 0].join(); let k = at.get(key); if (k === undefined) { at.set(key, k = rep.length); rep.push(i); sum.push([0, 0, 0, 0]); } const q = sum[k]; q[0] += x; q[1] += y; q[2] += z; q[3]++; return k; };
  for (let i = 0; i < n; i += 3) { const [a, b, c] = [0, 1, 2].map(j => id(ix ? ix[i + j] : i + j)); if (a !== b && b !== c && a !== c) out.push(a, b, c); }
  const o = new T.BufferGeometry(); for (const k in g.attributes) { const a = g.attributes[k], z = a.itemSize, f = new Float32Array(rep.length * z); rep.forEach((v, i) => { for (let j = 0; j < z; j++) f[i * z + j] = k === 'position' ? sum[i][j] / sum[i][3] : a.getComponent(v, j); }); o.setAttribute(k, new T.BufferAttribute(f, z)); } o.setIndex(out); return o;
};

export function traffic(scene, net, M, { count = 60, lite = false, R = 230, G = null } = {}) {
  const r = random(Date.now() & 0xffff), f = lite ? .45 : 1, dress = { ojol: ['#1f8f45', '#1a7a3a'], matic: ['#3a4a66', '#8c2d2d'] };
  const shapes = { mpv: car(SPEC.mpv, f), suv: car(SPEC.suv, f), hatch: car(SPEC.hatch, f), sedan: car(SPEC.sedan, f), taksi: car(SPEC.taksi, f), angkot: bus(true), boks: truck('boks'), pasir: truck('pasir'), bus: bus(false), ojol: merge(moto(false), person({ pose: 'matic', shirt: '#1f8f45', pants: '#1c1e22', helmet: '#1f8f45' })), matic: merge(moto(false), person({ pose: 'matic', shirt: '#3d5272', pants: '#2a2c33', helmet: '#b9bdc1' })) };
  for (const k in shapes) shapes[k].kolong = new T.PlaneGeometry(KIND[k][2] * (KIND[k][1] < 2.5 ? 1.2 : 1.32), KIND[k][1] * 1.16).rotateX(-Math.PI / 2).translate(0, .012, 0);
  // Tiap jenis punya dua mutu: utuh untuk yang dekat, ringan (+) untuk yang lebih dari 24 meter.
  for (const k of Object.keys(shapes)) { const o = shapes[k + '+'] = {}, c = KIND[k][1] < 2.5 ? .075 : .13; for (const m in shapes[k]) o[m] = ['plat', 'gambar', 'nama', 'kolong', 'lampu'].includes(m) ? shapes[k][m].clone() : ringkas(shapes[k][m], c); KIND[k + '+'] = KIND[k]; }
  const sets = {}, own = []; for (const k in shapes) { const n = Math.ceil(count * (KIND[k][0] / 104) * 2.2) + 2; sets[k] = { n, ms: Object.entries(shapes[k]).map(([m, g]) => { const o = new T.InstancedMesh(g, M[m], n); o.count = 0; o.frustumCulled = false; o.castShadow = m !== 'lampu' && m !== 'kolong'; if (m === 'kolong') o.renderOrder = 8; o.receiveShadow = m === 'cat'; if (m === 'cat') o.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); if (m === 'lampu') g.setAttribute('rem', o.rem = new T.InstancedBufferAttribute(new Float32Array(n), 1)); if (m === 'plat' || m === 'gambar') g.setAttribute('nomor', o.cell = new T.InstancedBufferAttribute(new Float32Array(n), 1)); scene.add(o); own.push(o); return o; }) }; sets[k].ms.forEach(o => { o.instanceMatrix = sets[k].ms[0].instanceMatrix; }); }
  const kinds = Object.keys(KIND).filter(k => !k.endsWith('+')), total = kinds.reduce((s, k) => s + KIND[k][0], 0), pick = () => { let t = r() * total; for (const k of kinds) if ((t -= KIND[k][0]) < 0) return k; return 'mpv'; };
  const eul = new T.Euler(0, 0, 0, 'YXZ'), lanes = net.E.filter(e => e.k < 6 && e.L > 6), cars = [], m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), p3 = new T.Vector3(), one = new T.Vector3(1, 1, 1), c3 = new T.Color();
  const offset = c => { const w = c.e.w, bike = c.len < 2.5; const o = c.e.one ? (w > 6.5 ? (c.side ? 1 : -1) * w * .235 : 0) + (bike ? c.jit : c.jit * .2) : w * .25 + (bike ? c.jit * .7 + .3 : c.jit * .15), m = max(.2, w / 2 - c.wid / 2 - .35); return max(-m, min(m, o)); };
  const free = (x, z, len, me) => cars.every(o => o === me || o.off || hypot(o.x - x, o.z - z) > (len + o.len) / 2 + 2.2);
  function spawn(c, P, first) { c.off = true;
    for (let t = 0; t < 14; t++) { const e = lanes[r() * lanes.length | 0], main = e.k < 4; if (!main && r() < .86) continue; const near = hypot(e.p[0][0] - P.x, e.p[0][1] - P.z); if (near > R + e.L) continue; let k = pick(); if (!main && ['bus', 'boks', 'pasir'].includes(k)) k = 'matic'; const dir = e.one || r() < .5 ? 1 : -1, s = r() * e.L; Object.assign(c, { e, dir, s, kind: k, len: KIND[k][1], wid: KIND[k][2], side: r() < .5, jit: (r() - .5) * 1.7, want: (main ? 6.5 + r() * 4.5 : 4 + r() * 2.5) * KIND[k][3], v: main ? 5 : 3, color: k === 'taksi' ? '#2d8cc0' : k === 'angkot' ? ['#2c7d52', '#d9a62b', '#2f5fa5'][r() * 3 | 0] : k === 'bus' ? ['#dfe3e6', '#2b6ea8'][r() * 2 | 0] : k === 'pasir' ? ['#2f6b46', '#b98a1d', '#27548a'][r() * 3 | 0] : k === 'matic' || k === 'ojol' ? ['#1c1e22', '#a11f26', '#2a5fa5', '#d8dadb'][r() * 4 | 0] : COLORS[r() * COLORS.length | 0], cell: k === 'angkot' || k === 'taksi' || k === 'bus' || k === 'boks' || k === 'pasir' ? 26 + (r() * 6 | 0) : r() * 26 | 0, art: r() * 8 | 0, stuck: 0, brake: 0, passed: null });
      net.point(e, dir, s, offset(c)); const l = hypot(pose.x - P.x, pose.z - P.z); if (l > R || l < (first ? 9 : 95) || !free(pose.x, pose.z, c.len, c)) continue; c.x = pose.x; c.z = pose.z; c.yaw = pose.yaw; c.nx = net.next(e, dir, r); c.off = false; return; } }
  for (let i = 0; i < count; i++) cars.push({ off: true });
  return {
    cars,
    fill(P) { cars.forEach(c => spawn(c, P, true)); },
    step(dt, P) {
      let tries = 3; for (const c of cars) {
        if (c.off) { if (tries-- > 0) spawn(c, P, false); continue; } if (hypot(c.x - P.x, c.z - P.z) > R + 40) { c.off = true; continue; }
        // jarak ke penghalang terdekat di depan: kendaraan lain atau pemain
        const fx = sin(c.yaw), fz = -cos(c.yaw); let gap = 60, lead = 99; const see = (x, z, len, w, v, yaw) => { const dx = x - c.x, dz = z - c.z, a = dx * fx + dz * fz; if (a <= 0 || a > 40) return; const s = abs(dx * -fz + dz * fx); if (s > (c.wid + w) / 2 + .15 + a * .02) return; const g = a - (c.len + len) / 2; if (g < gap) { gap = g; lead = v * max(0, cos(yaw - c.yaw)); } };
        for (const o of cars) if (o !== c && !o.off && !(c.push > 0 && cos(o.yaw - c.yaw) < .7)) see(o.x, o.z, o.len, o.wid, o.v, o.yaw); see(P.x, P.z, 2, .8, P.v, P.dir);
        const s0 = c.len < 2.5 ? 1 : 1.8, want = c.want * (c.L < 1 ? .5 : 1), ss = s0 + c.v * 1.1 + c.v * (c.v - lead) / 4.5, acc = 1.9 * (1 - (c.v / want) ** 4 - (gap < 55 ? (max(s0, ss) / max(.3, gap)) ** 2 : 0)), a = max(-7, acc); c.v = max(0, c.v + a * dt); c.brake += ((a < -.35 || c.v < .6 ? 1 : 0) - c.brake) * min(1, dt * 9);
        c.push = max(0, (c.push || 0) - dt); if (c.v < .25) { c.stuck += dt; if (c.stuck > 7) { c.push = 4; c.stuck = 0; } } else c.stuck = 0;
        c.s += c.v * dt; if (c.s >= c.e.L) { const n = c.nx; if (!n) { c.off = true; continue; } c.s -= c.e.L; [c.e, c.dir] = n; c.nx = net.next(c.e, c.dir, r); }
        net.point(c.e, c.dir, min(c.s, c.e.L), offset(c)); const k = min(1, dt * (2 + c.v * .35)), dy = ((pose.yaw - c.yaw + Math.PI) % 6.28319 + 6.28319) % 6.28319 - Math.PI; c.x += (pose.x - c.x) * k + fx * c.v * dt * (1 - k); c.z += (pose.z - c.z) * k + fz * c.v * dt * (1 - k); c.yaw += dy * min(1, dt * (1 + c.v * .3));
      }
    },
    draw(P, fx, fz) {
      for (const k in sets) sets[k].i = 0;
      for (const c of cars) { if (c.off) continue; const a = (c.x - P.x) * fx + (c.z - P.z) * fz; if (a < -26 || abs((c.z - P.z) * fx - (c.x - P.x) * fz) > max(0, a) * 1.6 + 16) continue; const s = sets[c.kind + (a * a + ((c.z - P.z) * fx - (c.x - P.x) * fz) ** 2 > 576 ? '+' : '')], i = s.i; if (i >= s.n) continue; s.i++; const y = G ? G.h(c.x, c.z) : 0; if (G && !G.flat) { const [gx, gz] = G.slope(c.x, c.z); q.setFromEuler(eul.set(Math.atan(gx * sin(c.yaw) - gz * cos(c.yaw)), -c.yaw, 0)); } else q.setFromAxisAngle(up, -c.yaw); m4.compose(p3.set(c.x, y + .03, c.z), q, one); s.ms[0].setMatrixAt(i, m4); s.ms.forEach(o => { if (o.instanceColor) o.setColorAt(i, c3.set(c.color)); if (o.rem) o.rem.setX(i, c.brake); if (o.cell) o.cell.setX(i, o.material === M.gambar ? c.art : c.cell); }); }
      for (const k in sets) sets[k].ms.forEach(o => { o.count = sets[k].i; o.visible = o.count > 0; if (!o.visible) return; o.instanceMatrix.needsUpdate = true; for (const a of [o.instanceColor, o.rem, o.cell]) if (a) a.needsUpdate = true; });
    },
    dispose() { own.forEach(o => { o.geometry.dispose(); o.dispose(); }); }
  };
}
