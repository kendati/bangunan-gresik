import * as T from '../../vendor/three.min.js';
const M = (c, o) => new T.MeshLambertMaterial({ color: c, ...o });
/** Badan dari potongan melintang [z, setengah lebar, setengah tinggi, tengah y, kekotakan]. */
function loft(rows, mat, n = 20, x0 = 0) {
  const P = [], I = [];
  rows.forEach(([z, w, h, y, k = 2]) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); P.push(x0 + Math.sign(c) * Math.abs(c) ** (2 / k) * w, y + Math.sign(s) * Math.abs(s) ** (2 / k) * h, z); } });
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; I.push(a, a + n, b, b, a + n, b + n); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return new T.Mesh(g, mat);
}
/** Sayap atau sirip dari akar ke ujung. Tiap sisi: [titik depan, titik belakang], tebal di tengahnya. `up` arah tebalnya. */
function blade(root, tip, t0, t1, up, mat) {
  const ring = ([a, b], t) => { const m = a.map((v, i) => v + (b[i] - v) * .4); return [a, m.map((v, i) => v + up[i] * t), b, m.map((v, i) => v - up[i] * t)]; }, A = ring(root, t0), B = ring(tip, t1), P = [];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; P.push(...A[i], ...A[j], ...B[i], ...B[i], ...A[j], ...B[j]); } P.push(...B[0], ...B[1], ...B[2], ...B[0], ...B[2], ...B[3]);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return new T.Mesh(g, mat);
}
/** Rudal pendek dengan empat sirip, menghadap -z. */
export function missile() {
  const g = new T.Group(), white = M(0xe9ecef), dark = M(0x3a424d), add = (geo, m, z) => { const o = new T.Mesh(geo.rotateX(-Math.PI / 2), m); o.position.z = z; g.add(o); };
  add(new T.CylinderGeometry(.09, .09, 2.5, 10), white, 0); add(new T.CylinderGeometry(.005, .09, .5, 10), dark, -1.5); add(new T.CylinderGeometry(.095, .095, .12, 10), M(0xf7c21a), -.8);
  for (const z of [.35, 1.1]) for (const r of [0, Math.PI / 2]) { const f = new T.Mesh(new T.BoxGeometry(.62, .02, .34), dark); f.position.z = z; f.rotation.z = r + Math.PI / 4; g.add(f); }
  return g;
}
/** Jet tempur bergaya Dassault Rafale: sayap delta, kanard di depannya, satu sirip tegak, dua mesin. Panjang 15,3 m, bentang 10,9 m, menghadap -z. */
export function jet() {
  const g = new T.Group(), D = { side: T.DoubleSide }, grey = M(0x8b98a5, D), light = M(0xa9b4be, D), dark = M(0x3b444e, D), black = M(0x14181d, D), glass = new T.MeshLambertMaterial({ color: 0x2b3f52, transparent: true, opacity: .82, emissive: 0x16263a });
  g.add(loft([[-7.3, .02, .02, -.12], [-6.9, .2, .19, -.1], [-6.2, .38, .37, -.05], [-5.4, .52, .52, 0]], dark));
  g.add(loft([[-5.4, .52, .52, 0], [-4.4, .64, .66, .08], [-3.2, .76, .78, .14], [-1.8, .95, .84, .12, 2.4], [0, 1.2, .84, .06, 2.8], [2.5, 1.3, .8, .04, 3], [4.8, 1.22, .68, .04, 3], [6.3, 1.05, .52, .04, 2.8]], grey, 24));
  g.add(loft([[-5.1, .05, .04, .5], [-4.6, .34, .36, .62], [-3.8, .44, .52, .74], [-2.9, .42, .46, .76], [-1.9, .2, .22, .74], [-1.5, .04, .05, .72]], glass, 16));
  g.add(loft([[-1.9, .24, .2, .74], [0, .34, .28, .74], [2.6, .28, .22, .72], [4.6, .1, .1, .62]], grey, 12));
  for (const s of [-1, 1]) {
    // Lubang udara di bawah pangkal sayap, lalu nosel dan nyala mesin.
    g.add(loft([[-2.9, .33, .4, -.42, 3], [-1.6, .42, .46, -.42, 3], [.6, .46, .44, -.36, 3], [2.6, .36, .3, -.28, 3]], grey, 14, s * .84), loft([[-2.93, .28, .35, -.42, 3], [-2.6, .02, .02, -.42]], black, 14, s * .84));
    g.add(loft([[5.9, .55, .55, .04], [6.9, .5, .5, .04], [7.7, .37, .37, .04]], dark, 18, s * .56), loft([[7.6, .34, .34, .04], [7.0, .02, .02, .04]], new T.MeshBasicMaterial({ color: 0xff8a3a, side: T.DoubleSide }), 14, s * .56));
    const up = [0, 1, 0];
    g.add(blade([[s * 1.05, -.05, -1.5], [s * 1.05, -.05, 5.3]], [[s * 5.1, -.16, 3.5], [s * 5.1, -.16, 5]], .16, .04, up, light), blade([[s * 1.0, .02, 5.2], [s * 1.0, .02, 5.9]], [[s * 4.9, -.14, 4.95], [s * 4.9, -.14, 5.45]], .05, .02, up, dark));
    g.add(blade([[s * .8, .42, -3.4], [s * .8, .42, -1.7]], [[s * 2.6, .5, -1.75], [s * 2.6, .5, -1.05]], .06, .02, up, light));
    const tip = missile(); tip.position.set(s * 5.2, -.16, 3.9); g.add(tip);
    const lamp = new T.Mesh(new T.SphereGeometry(.09, 8, 6), new T.MeshBasicMaterial({ color: s < 0 ? 0xff3b30 : 0x34d058 })); lamp.position.set(s * 5.1, -.1, 3.4); g.add(lamp);
  }
  g.add(blade([[0, .6, 2.3], [0, .6, 6.1]], [[0, 3.35, 5.3], [0, 3.35, 6.5]], .12, .04, [1, 0, 0], light), blade([[0, 3.3, 5.1], [0, 3.3, 6.6]], [[0, 3.5, 5.3], [0, 3.5, 6.6]], .09, .07, [1, 0, 0], dark));
  const probe = new T.Mesh(new T.CylinderGeometry(.045, .06, 1.7, 8).rotateX(-Math.PI / 2 + .12), light); probe.position.set(.42, .62, -5.5); g.add(probe);
  // Rudal di bawah sayap, muncul lagi setelah diisi ulang.
  const racks = [-1, 1].flatMap(s => [2.4, 3.6].map(x => { const m = missile(); m.position.set(s * x, -.55, 2.6); const p = new T.Mesh(new T.BoxGeometry(.1, .34, 1.2), dark); p.position.set(s * x, -.28, 2.8); g.add(m, p); return m; }));
  const flames = [-1, 1].map(s => { const f = new T.Mesh(new T.CylinderGeometry(.31, .02, 1, 14, 6, true).translate(0, -.5, 0).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 0 } },
    vertexShader: 'varying float z; void main(){ z = position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float t, k; varying float z; void main(){ float d = .6 + .4 * sin(z * 26. - t * 40.); float a = pow(1. - clamp(z, 0., 1.), 1.4) * (.35 + .65 * k) * d; gl_FragColor = vec4(mix(vec3(.35, .5, 1.), vec3(1., .62, .25), clamp(z * 2.2, 0., 1.)) * a, 0.); }' })); f.position.set(s * .56, .04, 7.6); g.add(f); return f; });
  g.rotation.order = 'YXZ'; let t = 0;
  return {
    group: g, racks,
    /** Tenaga mesin 0 sampai 1. */
    burn(dt, k) { t += dt; flames.forEach(f => { f.material.uniforms.t.value = t; f.material.uniforms.k.value = k; f.scale.set(1, 1, 1.6 + k * 4.2 + Math.random() * .3); }); }
  };
}
/** Kursi lontar, dan parasut yang mengembang. Titik nolnya di kaki penerbang. */
export function chute() {
  const seat = new T.Group(), cloth = new T.Group(), dark = M(0x26303f), box = (w, h, d, x, y, z, m = dark) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); seat.add(o); };
  box(.52, .1, .5, 0, .72, .05); box(.52, 1.1, .12, 0, 1.25, .36); box(.4, .2, .16, 0, 1.75, .36, M(0xd7263d)); box(.08, .5, .08, -.24, .5, .36); box(.08, .5, .08, .24, .5, .36);
  const n = 24, R = 3.4, warna = [M(0xf26a1b, { side: T.DoubleSide }), M(0xf6f4ee, { side: T.DoubleSide })];
  for (let i = 0; i < n; i++) cloth.add(new T.Mesh(new T.SphereGeometry(R, 3, 10, i / n * Math.PI * 2, Math.PI * 2 / n, .06, 1.35).scale(1, .62, 1).translate(0, 5.2, 0), warna[i % 2]));
  const line = new T.MeshBasicMaterial({ color: 0xe8e4da });
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, x = Math.cos(a) * 3.3, z = Math.sin(a) * 3.3, y = 4.15, l = Math.hypot(x, z, y), o = new T.Group(), c = new T.Mesh(new T.CylinderGeometry(.012, .012, l, 4).translate(0, l / 2, 0), line); c.rotation.x = Math.atan2(Math.hypot(x, z), y); o.rotation.y = Math.atan2(x, z); o.position.y = 1.5; o.add(c); cloth.add(o); }
  seat.visible = cloth.visible = false;
  return { seat, cloth };
}
