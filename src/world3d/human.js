import * as T from '../../vendor/three3d.min.js';
import { canvas, texture, random } from './tex.js';
import { FX } from './gfx.js';
const { sin, cos, PI, min, max, hypot, abs } = Math, V = T.Vector3, Qt = T.Quaternion, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, near = (a, b, dt, k = 9) => a + (b - a) * (1 - Math.exp(-dt * k));
/** Skala model terhadap meter; tinggi orangnya sekitar 1,7 m. */
export const SKALA = .94;
const berkas = f => new URL(`../../assets/dunia/orang/${f}.glb`, import.meta.url).href, bersih = n => n.replace(/^Bip01[_ ]?/, '').replace(/ /g, '_') || 'root';

/** Sikap duduk tiap kendaraan, dalam meter dari titik tengahnya di tanah (-z ke depan). */
export const DUDUK = {
  sport: { hip: [.9, .33], tunduk: .78, kepala: -.5, hand: [.29, .985, -.4], foot: [.17, .43, .33], siku: .35, lutut: .5 },
  matic: { hip: [.9, .27], tunduk: .14, kepala: -.05, hand: [.29, 1.055, -.28], foot: [.115, .42, -.2], siku: -.1, lutut: .28 },
  bonceng: { hip: [.95, .56], tunduk: .16, kepala: -.05, hand: [.17, .92, .3], foot: [.2, .4, .42], siku: 0, lutut: .6 }
};

/** Langkah lari satu kaki menurut fase 0..1: [maju, tinggi, tunduk telapak]. Sama dengan tokoh di Dunia Real, supaya telapak tidak meluncur. */
function stride(p, v, laju, tapak) {
  const a = v * tapak / laju / 2, ease = t => t * t * (3 - 2 * t); p = ((p % 1) + 1) % 1; if (p < tapak) { const t = p / tapak; return [a * (1 - 2 * t), 0, t < .2 ? -.12 * (1 - t / .2) : .75 * smooth(.42, 1, t) ** 1.4]; }
  const t = (p - tapak) / (1 - tapak), tinggi = clamp(.12 + v * .045, 0, .5); return [-a + 2 * a * ease(clamp(t * 1.04)) + sin(t * PI) * .06 - (1 - t) * t * .35, tinggi * sin(PI * t ** .72) ** 1.3, t < .3 ? .75 + .55 * sin(t / .3 * PI / 2) : 1.3 + (-.12 - 1.3) * ease((t - .3) / .7)];
}

/** Rangka satu orang. Sudut ditulis menurut sumbu badan model: x ke kiri badan, y ke atas, z ke depan. */
class Rangka {
  constructor(akar, clips) {
    this.akar = new T.Group(); this.akar.add(akar); this.b = {}; akar.traverse(o => { if (o.isBone || /^Bip01/.test(o.name)) this.b[bersih(o.name)] = o; });
    this.g = {}; clips.forEach(c => { const o = { len: c.duration, rot: {}, pos: null }; c.tracks.forEach(t => { const [n, k] = t.name.split('.'); if (k === 'position') o.pos = t; else o.rot[bersih(n)] = t.createInterpolant(); }); this.g[c.name] = o; });
    this.nama = Object.keys(this.g.idle_breathe.rot).filter(n => this.b[n]); this.ambil('idle_breathe', 0); this.akar.updateMatrixWorld(true);
    this.dasar = {}; for (const n of this.nama) { const b = this.b[n], up = b.parent.getWorldQuaternion(new Qt()); this.dasar[n] = { q: b.quaternion.clone(), up, down: up.clone().invert(), at: b.getWorldPosition(new V()), all: b.getWorldQuaternion(new Qt()) }; }
    this.p0 = this.b.Pelvis.position.clone(); this.pw = this.b.Pelvis.parent.matrixWorld.clone().invert(); const w = this.g.walk.pos; this.a0 = w.values.slice(0, 3); this.a1 = w.values.slice(-3); this.maju = w.createInterpolant(); this.laju = hypot(...this.a0.map((v, i) => this.a1[i] - v)) / this.g.walk.len;
    this.geser = 0; let best = -9; for (let i = 0; i < 48; i++) { this.ambil('walk', i / 48 * this.g.walk.len); this.akar.updateMatrixWorld(true); const z = this.b.L_Toe0.getWorldPosition(A).z - this.b.Pelvis.getWorldPosition(B).z; if (z > best) { best = z; this.geser = i / 48; } }
  }
  ambil(nama, t, w = 1, saring) { const g = this.g[nama]; if (!g || w < .002) return; t = clamp(t, 0, g.len - .01); for (const n of this.nama) if (g.rot[n] && (!saring || saring.test(n))) { const q = this.b[n].quaternion; w > .998 ? q.fromArray(g.rot[n].evaluate(t)) : q.slerp(Q.fromArray(g.rot[n].evaluate(t)), w); } }
  /** Sudut sendi mutlak terhadap sikap berdiri. */
  sendi(w, sudut) { if (w < .002) return; for (const n in sudut) { const d = this.dasar[n]; if (!d) continue; const a = sudut[n]; Q.copy(d.down).multiply(R.setFromEuler(E.set(a[0], a[1] || 0, a[2] || 0))).multiply(d.up).multiply(d.q); this.b[n].quaternion.slerp(Q, w); } }
  /** Panjangkan rantai dua tulang ke sasaran; sendi tengahnya menekuk ke arah kutub. */
  raih(atas, tengah, ujung, t, kutub, w = 1) {
    const b = this.b, u = b[atas], m = b[tengah], e = b[ujung], d = this.dasar, la = d[atas].at.distanceTo(d[tengah].at), lb = d[tengah].at.distanceTo(d[ujung].at); if (w < 1) { e.getWorldPosition(C); t = G.copy(C).lerp(t, w); }
    u.getWorldPosition(A); D.copy(t).sub(A); const l = clamp(D.length(), abs(la - lb) * 1.05, (la + lb) * .998); D.normalize(); const c = clamp((la * la + l * l - lb * lb) / (2 * la * l), -1, 1); F.copy(kutub).addScaledVector(D, -F.copy(kutub).dot(D)).normalize(); H.copy(A).addScaledVector(D, c * la).addScaledVector(F, Math.sqrt(1 - c * c) * la); K.copy(A).addScaledVector(D, l);
    this.arah(u, m, H); this.arah(m, e, K);
  }
  /** Putar tulang b supaya anaknya menuju titik t. */
  arah(b, anak, t) { b.getWorldPosition(A); anak.getWorldPosition(B).sub(A).normalize(); b.getWorldQuaternion(Q); Q2.setFromUnitVectors(B, C.copy(t).sub(A).normalize()).multiply(Q); b.parent.getWorldQuaternion(Q3).invert(); b.quaternion.copy(Q3.multiply(Q2)); b.updateWorldMatrix(false, true); }
  hadap(n, q) { const b = this.b[n]; b.parent.getWorldQuaternion(Q3).invert(); b.quaternion.copy(Q3.multiply(q)); b.updateWorldMatrix(false, true); }
  genggam(sisi, k) { if (k > .01) for (const f of [0, 1, 2, 3, 4]) for (const j of ['', '1', '2']) this.b[`${sisi}_Finger${f}${j}`]?.quaternion.multiply(Q.setFromAxisAngle(Z, (f ? .85 : .3) * k)); }
  pinggul(x, y, z) { this.b.Pelvis.position.set(x, y, z).applyMatrix4(this.pw); }

  /** Duduk di kendaraan. tarik: seberapa jauh setang diputar, -1 sampai 1. */
  duduk(s, t = 0, tarik = 0, tengok = 0) {
    this.ambil('idle_breathe', t % this.g.idle_breathe.len); const k = 1 / SKALA, tun = s.tunduk; this.pinggul(0, s.hip[0] * k, -s.hip[1] * k);
    this.sendi(1, { Pelvis: [tun * .4], Spine: [tun * .2], Spine1: [tun * .2], Spine2: [tun * .2], Neck: [s.kepala * .5, tengok * .5], Head: [s.kepala * .5, tengok] }); this.akar.updateMatrixWorld(true);
    for (const [n, e] of [['L', 1], ['R', -1]]) {
      this.raih(n + '_UpperArm', n + '_Forearm', n + '_Hand', P.set(e * s.hand[0] * k, s.hand[1] * k + .035, -s.hand[2] * k - .075 + e * tarik * .07), O.set(e * .75, -.8, s.siku - .4)); this.b[n + '_Forearm'].getWorldQuaternion(Q2); this.sendi(0, {}); this.genggam(n, 1);
      this.raih(n + '_Thigh', n + '_Calf', n + '_Foot', P.set(e * s.foot[0] * k, s.foot[1] * k + .06, -s.foot[2] * k - .1), O.set(e * s.lutut, .5, 1)); this.hadap(n + '_Foot', R.setFromAxisAngle(X, s === DUDUK.sport ? .5 : 0).multiply(this.dasar[n + '_Foot'].all));
    }
    this.akar.updateMatrixWorld(true);
  }
}
const X = new V(1, 0, 0), Z = new V(0, 0, 1), Y = new V(0, 1, 0), A = new V(), B = new V(), C = new V(), D = new V(), F = new V(), G = new V(), H = new V(), K = new V(), O = new V(), P = new V(), E = new T.Euler(), R = new Qt(), Q = new Qt(), Q2 = new Qt(), Q3 = new Qt();

/** Salin model bertulang: rangka baru, bentuk dan bahan dipakai bersama. */
function salin(asal) { const s = asal.clone(true), m = {}; s.traverse(o => { m[o.name] = o; }); const a = [], b = []; asal.traverse(o => o.isSkinnedMesh && a.push(o)); s.traverse(o => o.isSkinnedMesh && b.push(o)); b.forEach((o, i) => { o.bind(new T.Skeleton(a[i].skeleton.bones.map(q => m[q.name]), a[i].skeleton.boneInverses), a[i].bindMatrix); }); return s; }

const KAIN = [['#2f5f94', '#2a2c33', '#2f5f94'], ['#8a2f2f', '#23262e', '#8a2f2f'], ['#c9c5ba', '#3a322c', '#c9c5ba'], ['#3c4a3a', '#1f2126', '#3c4a3a'], ['#1f8f45', '#1c1e22', '#1f8f45'], ['#26282d', '#34507a', '#26282d'], ['#a8713a', '#2a2c33', '#ded8cc'], ['#5a3d66', '#201c26', '#5a3d66']];
/** Warna baju warga: [badan, celana, lengan]. Nomor 4 jaket hijau pengemudi ojek daring (tanpa merek). */
export const RUPA = KAIN.length;

/** Muat manusia untuk Dunia 3D. utuh: pakai model rapat untuk pemain. */
export async function manusia({ utuh = false } = {}) {
  const l = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder), [ringan, gerak, rapat] = await Promise.all([l.loadAsync(berkas('petugas-ringan')), l.loadAsync(berkas('gerak')), utuh ? l.loadAsync(berkas('petugas')).catch(() => null) : null]);
  const clips = gerak.animations, own = [], cari = (g, n) => { let o = null; g.traverse(q => { if (q.isSkinnedMesh && q.material.name.endsWith(n)) o = q; }); return o; };
  for (const g of [ringan, rapat]) g?.scene.traverse(o => { if (o.isSkinnedMesh) { o.frustumCulled = false; o.castShadow = o.receiveShadow = true; const m = o.material; m.envMapIntensity = .9; m.metalness = 0; m.metalnessMap = null; if (m.map) m.map.anisotropy = 8; if (m.name.endsWith('body')) m.normalScale.set(1.35, 1.35); own.push(m); } });
  const badan = cari(ringan.scene, 'body'), kepala = cari(ringan.scene, 'head');

  // ---------------------------------------------------------------- warna baju warga
  const S = 512, daerah = (() => { // tiap segitiga badan diwarnai menurut tulang yang memegangnya: merah badan, hijau kaki, biru lengan, kuning tangan, ungu sepatu
    const [c, x] = canvas(S, S, '#000'), g = badan.geometry, uv = g.attributes.uv, J = g.attributes.skinIndex, W = g.attributes.skinWeight, ix = g.index.array, N = badan.skeleton.bones.map(b => bersih(b.name)), jenis = n => /Hand|Finger/.test(n) ? '#ff0' : /Arm|Forearm|Clav/.test(n) ? '#00f' : /Foot|Toe/.test(n) ? '#f0f' : /Thigh|Calf|Pelvis/.test(n) ? '#0f0' : '#00f', V0 = i => { let b = 0, w = -1; for (let k = 0; k < 4; k++) { const q = W.getComponent(i, k); if (q > w) { w = q; b = J.getComponent(i, k); } } return jenis(N[b]); };
    x.lineWidth = 3; for (let i = 0; i < ix.length; i += 3) { const v = [V0(ix[i]), V0(ix[i + 1]), V0(ix[i + 2])], cu = (uv.getX(ix[i]) + uv.getX(ix[i + 1]) + uv.getX(ix[i + 2])) / 3, cv = (uv.getY(ix[i]) + uv.getY(ix[i + 1]) + uv.getY(ix[i + 2])) / 3, k = cu > .27 && cu < .73 && cv < .735 ? '#f00' : v[1] === v[2] ? v[1] : v[0]; x.fillStyle = x.strokeStyle = k; x.beginPath(); for (let j = 0; j < 3; j++) x[j ? 'lineTo' : 'moveTo'](uv.getX(ix[i + j]) * S, uv.getY(ix[i + j]) * S); x.closePath(); x.stroke(); x.fill(); } return x.getImageData(0, 0, S, S).data; })();
  const baca = (img, s = S) => { const [, x] = canvas(s, s); x.drawImage(img, 0, 0, s, s); return x.getImageData(0, 0, s, s); }, asliBadan = baca(badan.material.map.image), asliKepala = baca(kepala.material.map.image), halus = (() => { const [c, x] = canvas(24, 24), [, z] = canvas(S, S); x.drawImage(badan.material.map.image, 0, 0, 24, 24); z.imageSmoothingQuality = 'high'; z.drawImage(c, 0, 0, S, S); return z.getImageData(0, 0, S, S).data; })();
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), KULIT = [176, 124, 86];
  /** Ganti seragam petugas dengan baju biasa; lipatan dan bayangan kainnya tetap. rompi: warna rompi petugas (untuk pemain lain) dan tulisannya dibiarkan. */
  function baju([atas, bawah, lengan], rompi = false) {
    const o = new ImageData(new Uint8ClampedArray(asliBadan.data), S, S), p = o.data, a = rgb(atas), b = rgb(bawah), l = rgb(lengan), r = random(a[0] + 3);
    for (let i = 0; i < p.length; i += 4) { const R0 = daerah[i] > 127, G0 = daerah[i + 1] > 127, B0 = daerah[i + 2] > 127, lum = (p[i] + p[i + 1] + p[i + 2]) / 3, k = clamp(lum / max(12, (halus[i] + halus[i + 1] + halus[i + 2]) / 3), .72, 1.25), n = 1 + (r() - .5) * .07;
      if (rompi) { const kuning = p[i] - p[i + 2]; if (R0 && !G0 && !B0 && kuning > 60) for (let j = 0; j < 3; j++) p[i + j] = a[j] * lum / 165; continue; }
      const c = R0 && G0 ? KULIT : R0 && B0 ? [58, 50, 44] : B0 ? l : G0 ? b : R0 ? a : null; if (!c) continue; const g = c === a ? n : c === KULIT ? .94 + n * .06 : k * n; for (let j = 0; j < 3; j++) p[i + j] = c[j] * g; }
    return o;
  }
  /** Kulit wajah warga tanpa bayangan janggut tebal, rambut lebih gelap. */
  const wajah = (() => { const o = new ImageData(new Uint8ClampedArray(asliKepala.data), S, S), p = o.data; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, u = x / S, v = y / S; if (v > .36 && v < .52 && u > .3 && u < .7) { const k = smooth(.36, .41, v) * smooth(.52, .48, v) * smooth(.3, .36, u) * smooth(.7, .64, u) * (hypot((u - .5) / .06, (v - .4) / .03) < 1 ? 0 : .7), n = .96 + (p[i] % 7) / 90; p[i] += (184 * n - p[i]) * k; p[i + 1] += (130 * n - p[i + 1]) * k; p[i + 2] += (92 * n - p[i + 2]) * k; } } return o; })();

  // ---------------------------------------------------------------- warga: satu gambar untuk semua baju, badan di kiri dan kepala di kanan
  const petak = 2, W2 = S * 2, [KA, ka] = canvas(W2, S * 4); // 4 baris x 2 kolom pasangan akan terlalu lebar; tiap baris berisi badan dan kepala setengah ukuran
  { const [t, tx] = canvas(S, S); KAIN.forEach((k, i) => { const x0 = i % petak * S, y0 = (i / petak | 0) * S; tx.putImageData(baju(k), 0, 0); ka.drawImage(t, x0, y0, S / 2, S); tx.putImageData(wajah, 0, 0); ka.drawImage(t, x0 + S / 2, y0, S / 2, S); }); }
  const [KN, kn] = canvas(W2 / 2, S / 2); kn.drawImage(badan.material.normalMap.image, 0, 0, S / 2, S / 2); kn.drawImage(kepala.material.normalMap.image, S / 2, 0, S / 2, S / 2);
  const peta = texture(KA, { srgb: true, aniso: 8 }), serat = texture(KN, { aniso: 4 }); peta.flipY = serat.flipY = false; own.push(peta, serat);
  /** Bentuk warga dibekukan dari rangka: badan dan kepala jadi satu, memakai petak gambar menurut atribut rupa. */
  const beku = (r, tanpaKepala) => {
    const pos = [], nor = [], uv = [], idx = []; let at = 0; r.akar.updateMatrixWorld(true); const mesh = []; r.akar.traverse(o => o.isSkinnedMesh && /body|head/.test(o.material.name) && mesh.push(o)); const m = new T.Matrix4(), M = new T.Matrix4(), n3 = new T.Matrix3();
    for (const o of mesh) { const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, J = g.attributes.skinIndex, W = g.attributes.skinWeight, B = o.skeleton.bones.map((b, i) => new T.Matrix4().multiplyMatrices(b.matrixWorld, o.skeleton.boneInverses[i])), kp = o.material.name.endsWith('head');
      for (let i = 0; i < p.count; i++) { m.elements.fill(0); for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (w) { const e = B[J.getComponent(i, k)].elements; for (let j = 0; j < 16; j++) m.elements[j] += e[j] * w; } } M.multiplyMatrices(m, o.bindMatrix); A.fromBufferAttribute(p, i).applyMatrix4(M); C.fromBufferAttribute(n, i).applyMatrix3(n3.setFromMatrix4(M)).normalize(); pos.push(-A.x * SKALA, A.y * SKALA, -A.z * SKALA); nor.push(-C.x, C.y, -C.z); uv.push((u.getX(i) + (kp ? 1 : 0)) / 2, u.getY(i)); }
      for (const i of g.index.array) idx.push(i + at); at += p.count; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  };
  const RUPA_V = '#include <uv_vertex>\nvMapUv = (vMapUv + vec2(mod(rupa, 2.), floor(rupa / 2.))) * vec2(.5, .25);';
  /** Saat hujan, baju pengendara tertutup jas hujan yang lebih longgar dan mengilap. */
  const JAS_V = '\n{ float jb = step(uv.x, .5) * jasHujan; jasV = jb; float lp = sin(position.y * 23. + position.x * 31.) * .004 + sin(position.y * 57. - position.z * 40.) * .002; transformed += normal * jb * (.016 + lp); }', jas = s => { s.uniforms.jasHujan = FX.hujan; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float jasHujan; varying float jasV, jasR;').replace('#include <begin_vertex>', '#include <begin_vertex>' + JAS_V + '\njasR = rupa;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float jasV, jasR;').replace('#include <map_fragment>', '#include <map_fragment>\nif (jasV > .5) { float i = mod(jasR + .5, 5.); vec3 w = i < 1. ? vec3(.02, .06, .22) : i < 2. ? vec3(.55, .05, .04) : i < 3. ? vec3(.62, .38, .02) : i < 4. ? vec3(.03, .2, .09) : vec3(.12, .13, .15); diffuseColor.rgb = w * (.65 + .9 * dot(diffuseColor.rgb, vec3(.33))); }').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .3, jasV);'); };
  const kain = () => { const m = new T.MeshStandardMaterial({ map: peta, normalMap: serat, roughness: .82, envMapIntensity: .9 }); own.push(m); return m; };
  const bahanDuduk = kain(); bahanDuduk.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float rupa;').replace('#include <uv_vertex>', RUPA_V); jas(s); }; bahanDuduk.customProgramCacheKey = () => 'warga';

  const rangka = (g = ringan) => new Rangka(salin(g.scene), clips);
  /** Bentuk pengendara motor untuk lalu lintas, dan letak kepalanya untuk helm. */
  const pengendara = (() => { const r = rangka(); r.duduk(DUDUK.matic); const g = beku(r), h = r.b.Head.getWorldPosition(new V()); own.push(g); return { geo: g, bahan: bahanDuduk, kepala: [0, h.y * SKALA + .1, -h.z * SKALA - .03] }; })();

  /** Pejalan kaki: gerak jalan dan berdiri disimpan sebagai gambar letak titik, jadi puluhan orang bisa bergerak dengan sekali gambar. */
  function pejalan() {
    const r = rangka(), J = 16, D0 = 8, clipsF = []; for (let i = 0; i < J; i++) { const p = i / J, t = p * r.g.walk.len; r.ambil('walk', t); const s = r.maju.evaluate(t); r.b.Pelvis.position.copy(r.p0); r.b.Pelvis.position.add(A.set(...[0, 1, 2].map(k => s[k] - r.a0[k] - (r.a1[k] - r.a0[k]) * p))); clipsF.push(beku(r)); }
    r.b.Pelvis.position.copy(r.p0); for (let i = 0; i < D0; i++) { r.ambil('idle_look_around', i / D0 * r.g.idle_look_around.len); clipsF.push(beku(r)); }
    const n = clipsF[0].attributes.position.count, w = 1024, baris = Math.ceil(n / w), F_ = J + D0, data = new Float32Array(w * baris * F_ * 2 * 4); clipsF.forEach((g, f) => { const p = g.attributes.position.array, q = g.attributes.normal.array; for (let i = 0; i < n; i++) for (const [a, o] of [[p, 0], [q, F_ * baris]]) { const k = ((o + f * baris) * w + i) * 4; data[k] = a[i * 3]; data[k + 1] = a[i * 3 + 1]; data[k + 2] = a[i * 3 + 2]; } });
    const half = new Uint16Array(data.length); for (let i = 0; i < data.length; i++) half[i] = T.DataUtils.toHalfFloat(data[i]); const tex = new T.DataTexture(half, w, baris * F_ * 2, T.RGBAFormat, T.HalfFloatType); tex.needsUpdate = true; own.push(tex, clipsF[0]); clipsF.slice(1).forEach(g => g.dispose());
    const U = { gerakan: { value: tex } }, KEPALA = `attribute float fase, diam; uniform sampler2D gerakan; vec3 titik(float f, float o){ int i = gl_VertexID; return texelFetch(gerakan, ivec2(i % ${w}, int(o) * ${F_ * baris} + int(f) * ${baris} + i / ${w}), 0).xyz; } vec3 gerakkan(float o){ float n = diam > .5 ? ${D0}. : ${J}., a = diam > .5 ? ${J}. : 0., f = fract(fase) * n; return mix(titik(a + floor(f), o), titik(a + mod(floor(f) + 1., n), o), fract(f)); }`;
    const m = kain(); m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float rupa;' + KEPALA).replace('#include <uv_vertex>', RUPA_V).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(gerakkan(1.));').replace('#include <begin_vertex>', 'vec3 transformed = gerakkan(0.);'); }; m.customProgramCacheKey = () => 'pejalan';
    const dalam = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); dalam.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + KEPALA).replace('#include <begin_vertex>', 'vec3 transformed = gerakkan(0.);'); }; own.push(dalam);
    return { geo: clipsF[0], bahan: m, dalam, langkah: r.laju * r.g.walk.len * SKALA };
  }

  // ---------------------------------------------------------------- orang bertulang: pemain, pemain lain, dan pengemudi yang turun
  const helm = (warna, kaca = true) => { const g = new T.Group(), c = new T.MeshStandardMaterial({ color: warna, roughness: .16, envMapIntensity: 1.2 }), k = new T.MeshStandardMaterial({ color: '#07090b', roughness: .06, metalness: .4, envMapIntensity: 1.5 }), d = new T.MeshStandardMaterial({ color: '#141518', roughness: .7 }), add = (q, m, y = 0, z = 0, s = [1, 1, 1]) => { const o = new T.Mesh(q, m); o.position.set(0, y, z); o.scale.set(...s); o.castShadow = true; g.add(o); own.push(q); }; own.push(c, k, d);
    add(new T.SphereGeometry(.158, 28, 18, 0, 2 * PI, 0, PI * .6), c, .015, .0, [.95, 1.02, 1.12]); add(new T.CylinderGeometry(.143, .125, .1, 26, 1, true, .62, 2 * PI - 1.24).scale(1, 1, 1.1), c, -.085); add(new T.CylinderGeometry(.146, .146, .02, 26, 1, true), d, -.032, 0, [.96, 1, 1.12]); if (kaca) add(new T.SphereGeometry(.161, 22, 10, PI * .5 - 1, 2, PI * .4, PI * .24), k, .02, .003, [.95, 1.02, 1.13]); return g; };
  /** o.rupa: nomor baju warga (tanpa: petugas DCKPKP); o.rompi: warna rompi petugas; o.helm: warna helm. */
  function orang(o = {}) {
    const src = rapat && o.utuh ? rapat : ringan, r = rangka(src), g = new T.Group(); r.akar.scale.setScalar(SKALA); r.akar.rotation.y = PI; g.add(r.akar); let helmProyek = null; const milik = []; r.akar.traverse(q => { if (q.isSkinnedMesh) { q.castShadow = true; if (/helmet/.test(q.material.name)) helmProyek = q; } });
    const ganti = (akhir, data) => r.akar.traverse(q => { if (q.isSkinnedMesh && q.material.name.endsWith(akhir)) { const [c, x] = canvas(S, S); x.putImageData(data, 0, 0); const t = texture(c, { srgb: true }); t.flipY = false; q.material = q.material.clone(); q.material.map = t; milik.push(q.material, t); } });
    if (o.rupa != null) { ganti('body', baju(KAIN[o.rupa % RUPA])); ganti('head', wajah); } else if (o.rompi) ganti('body', baju([o.rompi, '#24344f', '#24344f'], true));
    const topi = helm(o.helm || '#f1f1ee'); topi.scale.setScalar(.93 / SKALA); r.b.Head.add(topi); { r.akar.updateMatrixWorld(true); const d = r.dasar.Head; topi.quaternion.copy(d.all).invert(); topi.position.copy(P.set(0, .105, .03)).applyQuaternion(topi.quaternion); }
    let fase = 0, jam = 0, diam = 0, seat = null, lambai = -1, joget = 0, pandang = 0, muka = null, putar = 0, turun = 0, basah = 0; const w = { walk: 0, run: 0, look: 0, wave: 0, joget: 0, aim: 0 };
    const kaki = ['L', 'R'].map((s, i) => ({ s, e: i ? -1 : 1, ball: r.dasar[s + '_Toe0'].at.clone(), ankle: r.dasar[s + '_Foot'].at.clone().sub(r.dasar[s + '_Toe0'].at), q: r.dasar[s + '_Foot'].all, la: r.dasar[s + '_Thigh'].at.distanceTo(r.dasar[s + '_Calf'].at) + r.dasar[s + '_Calf'].at.distanceTo(r.dasar[s + '_Foot'].at), to: new V(), tq: new Qt() }));
    const pasang = y => { r.akar.scale.setScalar(SKALA); r.akar.rotation.y = PI; r.akar.position.set(0, y, 0); r.akar.parent = g; };
    return {
      group: g, r, lambai() { if (lambai < 0) lambai = 0; }, get melambai() { return lambai >= 0; }, joget(t = 6) { joget = joget > 0 ? 0 : t; }, get berjoget() { return joget > 0; },
      /** Helm motor atau helm proyek. */
      pakaiHelm(motor) { topi.visible = motor; if (helmProyek) helmProyek.visible = !motor && o.rupa == null; },
      basahi(k) { basah = k; r.akar.traverse(q => { if (q.isSkinnedMesh) { if (!q.material.userData.milik) { q.material = q.material.clone(); q.material.userData = { ...q.material.userData, milik: 1, kasar: q.material.roughness }; milik.push(q.material); } q.material.roughness = q.material.userData.kasar * (1 - k * .75); q.material.color.setScalar(1 - k * .42); } }); },
      /** v laju, seat nama sikap duduk atau null, setir -1..1, aim sudut arah tangan atau null. */
      step(dt, v = 0, { duduk = null, setir = 0, aim = null, y = 0, arah = 0 } = {}) {
        jam += dt; joget = max(0, joget - dt); if (lambai >= 0 && (lambai += dt) > r.g.wave.len - .2) lambai = -1; w.wave = near(w.wave, lambai >= 0 ? 1 : 0, dt, 8); w.aim = near(w.aim, aim !== null ? 1 : 0, dt, 12); if (aim !== null) pandang = aim;
        r.akar.parent = null; r.akar.scale.setScalar(1); r.akar.rotation.y = 0; r.akar.position.set(0, 0, 0); // sendi dihitung di titik nol, lalu dipasang kembali ke dunia
        if (duduk) { seat = DUDUK[duduk] || DUDUK.matic; r.duduk(seat, jam, setir, clamp(-setir * .35, -.4, .4)); if (w.wave > .01 && lambai >= 0) { const q = sin(jam * 9) * .3; r.b.R_UpperArm.getWorldPosition(P); P.x += -.3 + q * .4; P.y += .48; P.z += .1; r.raih('R_UpperArm', 'R_Forearm', 'R_Hand', P.clone(), O.set(-1, -.6, 0), w.wave); } pasang(0); muka = null; return; }
        v /= SKALA; const dy = muka === null ? 0 : Math.atan2(sin(arah - muka), cos(arah - muka)); muka = arah; putar = near(putar, dt > 0 ? clamp(dy / dt, -6, 6) : 0, dt, 8); diam = v < .15 ? diam + dt : 0; const langkahDi = v < .3 ? clamp(abs(putar) * .5 - .2) : 0;
        w.walk = near(w.walk, v > .1 ? 1 : langkahDi, dt); w.run = near(w.run, smooth(2.3, 3.7, v), dt, 8); w.look = near(w.look, diam > 5 && (diam - 5) % 13 < 4.6 && lambai < 0 && !joget ? 1 : 0, dt, 3); w.joget = near(w.joget, joget > 0 && v < .3 ? 1 : 0, dt, 5);
        const jalan = clamp(.55 + v * .42, .7, 1.5) / r.g.walk.len, lari = clamp(1.05 + v * .1, 1.3, 1.95), tapak = clamp(.42 - v * .022, .22, .36), laju = jalan + (lari - jalan) * w.run; fase = (fase + dt * laju * (v > .1 ? 1 : langkahDi)) % 1; const tw = fase * r.g.walk.len;
        r.ambil('idle_breathe', jam % r.g.idle_breathe.len); r.ambil('idle_look_around', (diam - 5) % 13, w.look); r.ambil('walk', tw, w.walk); const pel = r.b.Pelvis.position.copy(r.p0); if (w.walk > .002) { const s = r.maju.evaluate(tw); pel.addScaledVector(A.set(...[0, 1, 2].map(i => s[i] - r.a0[i] - (r.a1[i] - r.a0[i]) * fase)), w.walk); }
        const p = fase - r.geser, ay = cos((p - .04) * PI * 2), k = clamp(v / 8, .45, 1); r.sendi(w.run, { Pelvis: [.04 + k * .08, -ay * .12], Spine: [.03 + k * .06, ay * .11], Spine1: [.05, ay * .11], Spine2: [.03, ay * .1], Neck: [-.08, -ay * .1], Head: [-.08 - k * .06, -ay * .1], L_UpperArm: [.22 + ay * .8 * k, 0, .05], R_UpperArm: [.22 - ay * .8 * k, 0, -.05], L_Forearm: [-1.45 + ay * .3, .3], R_Forearm: [-1.45 - ay * .3, -.3] });
        r.ambil('wave', lambai < 0 ? r.g.wave.len : lambai, w.wave, /R_(Clav|Upper|Fore|Hand|Finger)|Head|Neck/);
        const j = jam * 7.2; r.sendi(w.joget, { Pelvis: [0, sin(j) * .25, sin(j) * .12], Spine: [.05, -sin(j) * .1, -sin(j) * .1], Spine1: [0, 0, -sin(j) * .08], Spine2: [sin(j * 2) * .05], Neck: [0, sin(j) * .2], Head: [sin(j * 2) * .08, sin(j) * .15], L_UpperArm: [-.9 - sin(j) * .5, 0, .5], R_UpperArm: [-.9 + sin(j) * .5, 0, -.5], L_Forearm: [-1.7 - sin(j) * .5, .3], R_Forearm: [-1.7 + sin(j) * .5, -.3] });
        r.akar.updateMatrixWorld(true);
        if (w.aim > .002) { r.b.R_UpperArm.getWorldPosition(P); P.add(A.set(.14, sin(pandang) * .62 - .02, cos(pandang) * .62)); r.raih('R_UpperArm', 'R_Forearm', 'R_Hand', P.clone(), O.set(-1, -1, 0), w.aim); r.genggam('R', w.aim); }
        const m = max(w.walk, w.run, w.joget); if (m > .002) {
          const s = v / (jalan * r.g.walk.len * r.laju), kecil = v < .3 ? .25 : s; for (const q of kaki) { const toe = r.b[q.s + '_Toe0'].getWorldPosition(A); r.b[q.s + '_Foot'].getWorldQuaternion(q.tq); r.b.Pelvis.getWorldPosition(B); q.to.set(toe.x + (q.ball.x - toe.x) * .3, max(q.ball.y, toe.y), B.z + (toe.z - B.z - q.ball.z) * (1 + (kecil - 1) * w.walk) + q.ball.z); if (w.run > .002) { const [z, h, tun] = stride(p + (q.e < 0 ? .5 : 0), v, lari, tapak); q.to.lerp(D.set(q.ball.x * .62, q.ball.y + h, z + .06), w.run); q.tq.slerp(Q.setFromAxisAngle(X, tun).multiply(q.q), w.run); } if (w.joget > .002) q.to.lerp(D.set(q.ball.x * 1.5, q.ball.y + max(0, sin(j) * q.e) * .07, q.ball.z), w.joget), q.tq.slerp(q.q, w.joget); }
          let perlu = w.run * (.045 + .035 * cos((p - tapak / 2) * PI * 4)) + w.joget * (.05 + .03 * abs(sin(j))), lebih = 0; for (const q of kaki) { if (w.run > .5 && q.to.y > q.ball.y + .04) continue; r.b[q.s + '_Thigh'].getWorldPosition(A); D.copy(q.ankle).applyQuaternion(Q.copy(q.tq).multiply(Q2.copy(q.q).invert())).add(q.to); const l = q.la * .992, rr = min(l * .95, hypot(D.x - A.x, D.z - A.z)); lebih = max(lebih, A.y - perlu - D.y - Math.sqrt(l * l - rr * rr)); } turun = near(turun, min(.2, lebih), dt, 11);
          r.b.Pelvis.getWorldPosition(P); P.y -= perlu + turun; pel.copy(P).applyMatrix4(r.pw); r.akar.updateMatrixWorld(true); for (const q of kaki) { D.copy(q.ankle).applyQuaternion(Q.copy(q.tq).multiply(Q2.copy(q.q).invert())).add(q.to); r.raih(q.s + '_Thigh', q.s + '_Calf', q.s + '_Foot', D.clone(), O.set(q.ball.x * .25, 0, 1)); r.hadap(q.s + '_Foot', q.tq.clone()); }
        } else turun = 0;
        const air = clamp(y * 3); r.sendi(air * .75, { L_Thigh: [-.75], L_Calf: [1.1], R_Thigh: [-.2], R_Calf: [.75], L_UpperArm: [-.35, 0, .55], R_UpperArm: [-.35, 0, -.55] }); if (w.run > .05) { r.genggam('L', w.run * .5); r.genggam('R', w.run * .5); }
        pasang(y);
      },
      dispose() { g.removeFromParent(); milik.forEach(m => m.dispose()); r.akar.traverse(q => q.isSkinnedMesh && q.skeleton.dispose()); }
    };
  }
  return { orang, pengendara, pejalan, KAIN, dispose() { own.forEach(o => o.dispose()); for (const g of [ringan, rapat]) g?.scene.traverse(o => { o.geometry?.dispose(); if (o.material) for (const k of ['map', 'normalMap', 'roughnessMap']) o.material[k]?.dispose(); }); } };
}
