import * as T from '../../vendor/three.min.js';
import { sky, light } from './jet.js';
/** Tulisan di atas bidang tembus pandang, dipakai di tas dan dada tokoh. */
function label(text, w, h, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const x = c.getContext('2d');
  x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${c.height}px "Plus Jakarta Sans", Arial, sans-serif`; const k = 500 / x.measureText(text).width; x.translate(256, c.height / 2); x.scale(k, Math.min(1.3 * k, 1)); x.fillText(text, 0, c.height * .05);
  const t = new T.Texture(c); t.anisotropy = 4; t.needsUpdate = true;
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
}
/** Tokoh cadangan dari bentuk sederhana, dipakai bila model manusia gagal diunduh. */
function simple() {
  const g = new T.Group(), body = new T.Group(), M = c => new T.MeshLambertMaterial({ color: c }), navy = M(0x12336e), gold = M(0xf7c21a), skin = M(0xc68b5f), dark = M(0x26303f), white = M(0xf4f6fa);
  const add = (p, geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); p.add(m); return m; };
  g.add(body);
  add(body, new T.CapsuleGeometry(.19, .34, 4, 12), white, 0, 1.13, 0).scale.set(1.05, 1, .72);
  add(body, new T.BoxGeometry(.4, .42, .16), gold, 0, 1.18, .2);
  const back = label('DCKPKP', .385, .13, '#0a1a38'), chest = label('DCKPKP', .24, .08, '#12336e'); back.position.set(0, 1.25, .282); chest.position.set(0, 1.24, -.147); chest.rotation.y = Math.PI; body.add(back, chest);
  add(body, new T.CylinderGeometry(.06, .07, .1, 10), skin, 0, 1.44, 0);
  add(body, new T.SphereGeometry(.135, 16, 12), skin, 0, 1.57, 0);
  add(body, new T.SphereGeometry(.145, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), navy, 0, 1.59, 0);
  add(body, new T.BoxGeometry(.2, .02, .14), navy, 0, 1.6, -.18);
  const limb = (x, y, w, l, mat, end, endMat) => { const p = new T.Group(); p.position.set(x, y, 0); add(p, new T.CapsuleGeometry(w, l, 3, 8), mat, 0, -l / 2, 0); add(p, end, endMat, 0, -l - w * .8, end.type === 'BoxGeometry' ? -.04 : 0); body.add(p); return p; };
  const legs = [-1, 1].map(s => limb(s * .1, .84, .08, .64, navy, new T.BoxGeometry(.13, .09, .27), dark)), arms = [-1, 1].map(s => limb(s * .235, 1.36, .055, .46, white, new T.SphereGeometry(.06, 8, 6), skin));
  const shade = new T.Mesh(new T.CircleGeometry(.42, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: .32, depthWrite: false })); shade.position.y = .02; g.add(shade);
  let phase = 0, amp = 0;
  return {
    group: g, hand: arms[1],
    /** v laju dalam m/detik, y tinggi lompatan. */
    step(dt, v, y, fly = false, aim = null) {
      phase += dt * (v > 5 ? 11 : 7.5) * (v > .2 ? 1 : 0); amp += ((y > .02 ? .5 : Math.min(1, v / 6) * .75) - amp) * Math.min(1, dt * 10);
      const s = Math.sin(phase) * amp; legs[0].rotation.x = s; legs[1].rotation.x = -s; arms[0].rotation.x = -s * .8; arms[1].rotation.x = s * .8;
      body.position.y = y + Math.abs(Math.cos(phase)) * amp * .05; body.rotation.x = fly ? -Math.min(1.1, v * .11) : -Math.min(.14, v * .016); shade.scale.setScalar(1 / (1 + y)); shade.visible = y < 12;
      if (fly) { legs[0].rotation.x = -.12 + Math.sin(phase * .3) * .08; legs[1].rotation.x = -.25; arms[0].rotation.x = -.25; arms[1].rotation.x = -.25; arms[0].rotation.z = -.35; } else arms[0].rotation.z = 0;
      if (aim !== null) arms[1].rotation.x = Math.PI / 2 + aim - body.rotation.x;
    },
    dispose() { g.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); }
  };
}

// ------------------------------------------------------------ manusia
/** Bahan kulit dan kain: warna, serat, dan kilap dari tekstur; cahaya dari foto 360 di sekelilingnya. */
function cloth(m, kulit) {
  const tex = (t, d) => { if (t) { t.colorSpace = ''; t.anisotropy = 4; t.needsUpdate = true; } return { value: t || d }; };
  return new T.ShaderMaterial({ uniforms: { ...sky, foto: tex(m.map), serat: tex(m.normalMap), kasar: tex(m.roughnessMap) },
    vertexShader: `varying vec2 u; varying vec3 n, w; // w: letak terhadap kamera, supaya tetap teliti jauh dari titik nol dunia
      #include <skinning_pars_vertex>
      void main(){
        #include <skinbase_vertex>
        #include <beginnormal_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        u = uv; n = mat3(modelMatrix) * objectNormal; vec4 q = modelViewMatrix * vec4(transformed, 1.); w = transpose(mat3(viewMatrix)) * q.xyz; gl_Position = projectionMatrix * q; }`,
    fragmentShader: `uniform sampler2D env, foto, serat, kasar; uniform float rot, power; uniform vec3 sun; varying vec2 u; varying vec3 n, w;
      vec3 at(vec3 d, float l){ vec3 c = textureLod(env, vec2((atan(d.x, -d.z) - rot) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.1415927 + .5), l).rgb; return c * c; }
      void main(){
        vec3 V = normalize(-w), G = normalize(n), px = dFdx(w), py = dFdy(w), b = texture2D(foto, u).rgb; b *= b; vec2 ux = dFdx(u), uy = dFdy(u);
        vec3 a1 = cross(py, G), a2 = cross(G, px), t = a1 * ux.x + a2 * uy.x, s = a1 * ux.y + a2 * uy.y; float k = max(dot(t, t), dot(s, s)); vec3 m = texture2D(serat, u).xyz * 2. - 1.;
        vec3 N = k > 0. ? normalize((t * m.x + s * m.y) * inversesqrt(k) + G * max(.2, m.z)) : G; float r = clamp(texture2D(kasar, u).g, .3, 1.), nv = max(.05, dot(N, V)), nl = dot(N, sun);
        vec3 hangat = ${kulit ? 'vec3(clamp(nl * .8 + .2, 0., 1.), clamp(nl * .9 + .1, 0., 1.), max(0., nl))' : 'vec3(max(0., nl))'};
        vec3 dif = at(N, 5.5) * .45 + at(normalize(N + vec3(0., .8, 0.)), 6.) * .35 + at(normalize(N + vec3(.6, 0., .6)), 6.) * .1 + at(normalize(N - vec3(.6, 0., .6)), 6.) * .1 + vec3(.05, .054, .06);
        float teduh = mix(.62, 1., smoothstep(-.9, .5, N.y)), a = r * r, h = max(0., dot(N, normalize(sun + V))), q = h * h * (a * a - 1.) + 1., g = min(4., a * a / (3.1416 * q * q) * .25 / max(.2, nv)), F = .04 + (1. - r) * .5 * pow(1. - nv, 5.);
        vec3 col = b * (dif * teduh * 1.15 + vec3(1., .95, .86) * hangat * power * .85) + at(reflect(-V, N), 2. + r * 5.) * F * teduh + vec3(1., .95, .86) * power * max(0., nl) * g * .04;
        gl_FragColor = vec4(sqrt(col / (1. + col * .18)), 1.); }` });
}
const X = new T.Vector3(1, 0, 0), near = (a, b, dt, k = 9) => a + (b - a) * Math.min(1, dt * k);
const load = () => { const l = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder), url = f => new URL(`../../assets/dunia/orang/${f}.glb`, import.meta.url).href; return Promise.all([l.loadAsync(url('petugas')), l.loadAsync(url('gerak'))]); };

/** Tokoh pejalan: manusia bertulang dengan rompi DCKPKP. Tinggi 1,8 m, menghadap -z. Model Microsoft Rocketbox (MIT). */
export function avatar() {
  const g = new T.Group(), hand = new T.Group(), shade = new T.Mesh(new T.CircleGeometry(.42, 24).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 p; void main(){ p = position.xz / .42; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 p; void main(){ gl_FragColor = vec4(0., 0., 0., .5 * pow(max(0., 1. - length(p)), 1.3)); }' }));
  let man = null, spare = null, gone = false, phase = 0, clock = 0; const W = { walk: 0, run: 0, fly: 0, hang: 0, seat: 0, aim: 0, tilt: 0 }; shade.position.y = .02; shade.scale.setScalar(1.25); g.add(shade, hand);
  if (!sky.env.value) light();
  const ready = load().then(([body, moves]) => { if (!gone) man = build(body.scene, moves.animations); }).catch(e => { console.error(e); if (gone) return; spare = simple(); g.add(spare.group); shade.visible = false; [...hand.children].forEach(o => spare.hand.add(o)); });

  function build(root, clips) {
    const inner = new T.Group(), bones = {}; // Rangka dihitung di titik nolnya sendiri dan hanya kulitnya yang masuk ke dunia; kalau tidak, helm dan rambut saling tembus karena angka koordinatnya besar.
    const skins = []; inner.add(root);
    root.traverse(o => { if (o.isBone || /^Bip01/.test(o.name)) bones[o.name.replace(/^Bip01_?/, '') || 'root'] = o; if (o.isSkinnedMesh) { skins.push(o); o.frustumCulled = false; o.bindMode = 'detached'; o.bindMatrixInverse.identity(); const m = o.material; o.material = cloth(m, /head/.test(m.name)); m.dispose(); } });
    const track = name => { const c = clips.find(a => a.name === name), out = { len: c.duration, rot: {}, pos: null }; c.tracks.forEach(t => { const [n, k] = t.name.split('.'), b = n.replace(/^Bip01_?/, ''); if (k === 'position') out.pos = t; else out.rot[b] = t.createInterpolant(); }); return out; };
    const idle = track('idle_breathe'), walk = track('walk'), names = Object.keys(idle.rot).filter(n => bones[n]);
    names.forEach(n => bones[n].quaternion.fromArray(idle.rot[n].evaluate(0))); root.updateMatrixWorld(true);
    // Sikap dasar: untuk tiap tulang, simpan arah induknya supaya sudut di bawah ditulis menurut sumbu badan (x menyamping, y ke atas, z ke depan).
    const base = {}; names.forEach(n => { const b = bones[n]; base[n] = { q: b.quaternion.clone(), up: b.parent.getWorldQuaternion(new T.Quaternion()), at: b.getWorldPosition(new T.Vector3()) }; base[n].down = base[n].up.clone().invert(); });
    const turn = (n, r, out) => out.copy(base[n].down).multiply(r).multiply(base[n].up).multiply(base[n].q);
    const way = (a, b) => base[b].at.clone().sub(base[a].at).normalize(), arm = { R: [way('R_UpperArm', 'R_Forearm'), way('R_Forearm', 'R_Hand')], L: [way('L_UpperArm', 'L_Forearm'), way('L_Forearm', 'L_Hand')] };
    const p0 = bones.Pelvis.position.clone(), foot = ['L_Toe0', 'R_Toe0', 'L_Foot', 'R_Foot'].map(n => [bones[n], base[n].at.y]);
    // Clip jalan membawa badan maju; geseran itu dibuang karena posisinya diatur dunia.
    const wp = walk.pos, a0 = wp.values.slice(0, 3), a1 = wp.values.slice(-3), step = wp.createInterpolant();
    skins.forEach(o => { o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1); g.add(o); });
    return { inner, bones, names, base, idle, walk, turn, arm, p0, foot, step, a0, a1 };
  }
  const E = new T.Euler(), R = new T.Quaternion(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), V = new T.Vector3(), V2 = new T.Vector3();
  /** Sudut sendi (x, y, z) dalam radian menurut sumbu badan; x negatif mengayun ke depan. */
  const lean = (m, w, sudut) => { if (w < .002) return; for (const n in sudut) { const a = sudut[n]; m.turn(n, R.setFromEuler(E.set(a[0], a[1] || 0, a[2] || 0)), Q); m.bones[n].quaternion.slerp(Q, w); } };
  const reach = (m, w, s, dir, dir2 = dir) => { if (w < .002) return; const a = m.arm[s]; Q2.setFromUnitVectors(a[0], dir); m.turn(s + '_UpperArm', Q2, Q); m.bones[s + '_UpperArm'].quaternion.slerp(Q, w); R.setFromUnitVectors(a[1], dir2); m.turn(s + '_Forearm', Q2.invert().multiply(R), Q); m.bones[s + '_Forearm'].quaternion.slerp(Q, w); };

  return {
    group: g, hand, ready, light,
    /** v laju dalam m/detik, y tinggi lompatan, aim sudut tembak, sikap 'duduk' (kursi lontar) atau 'gantung' (parasut). */
    step(dt, v, y, fly = false, aim = null, sikap = null) {
      if (spare) { spare.step(dt, v, y, fly, aim); return; }
      shade.scale.setScalar(1.25 / (1 + y)); shade.visible = y < 12; if (!man) return;
      const m = man, b = m.bones, ground = !fly && !sikap; clock += dt;
      W.walk = near(W.walk, ground && v > .15 ? 1 : 0, dt, 8); W.run = near(W.run, ground ? Math.min(1, Math.max(0, (v - 3.4) / 2.2)) : 0, dt, 7); W.fly = near(W.fly, fly && !sikap ? 1 : 0, dt, 6); W.hang = near(W.hang, sikap === 'gantung' ? 1 : 0, dt, 6); W.seat = near(W.seat, sikap === 'duduk' ? 1 : 0, dt, 20); W.aim = near(W.aim, aim !== null ? 1 : 0, dt, 12); W.tilt = near(W.tilt, fly && !sikap ? Math.min(1.05, v * .1) : 0, dt, 5);
      // Irama langkah mengikuti laju, langkah kaki kiri dan kanan berselang setengah putaran.
      const beat = (Math.min(1.75, Math.max(.8, v / 1.75)) / m.walk.len) * (1 - W.run) + W.run * 1.5; phase = (phase + dt * beat * (v > .15 ? 1 : 0)) % 1;
      const ti = clock % m.idle.len, tw = phase * m.walk.len; for (const n of m.names) { b[n].quaternion.fromArray(m.idle.rot[n].evaluate(ti)); if (W.walk > .002 && m.walk.rot[n]) b[n].quaternion.slerp(Q.fromArray(m.walk.rot[n].evaluate(tw)), W.walk); }
      b.Pelvis.position.copy(m.p0); if (W.walk > .002) { const s = m.step.evaluate(tw); V.set(...[0, 1, 2].map(i => s[i] - m.a0[i] - (m.a1[i] - m.a0[i]) * phase)); b.Pelvis.position.addScaledVector(V, W.walk); }
      if (W.run > .002) {
        const leg = k => { const p = (phase + k) * Math.PI * 2, c = Math.cos(p); return [-.3 - .64 * Math.sin(p), .3 + 1.5 * Math.pow(Math.max(0, Math.cos(p - .35 + .6)), 1.4), -.05 + .45 * Math.max(0, -Math.sin(p + .5)) - .1 * c]; }, l = leg(0), r = leg(.5), sw = Math.sin(phase * Math.PI * 2);
        lean(m, W.run, { Pelvis: [.1, -sw * .13, 0], Spine: [.07, sw * .12, 0], Spine1: [.05, sw * .12, 0], Spine2: [.03, sw * .1, 0], Neck: [-.08, -sw * .1, 0], Head: [-.12, -sw * .1, 0], L_Thigh: [l[0]], L_Calf: [l[1]], L_Foot: [l[2]], R_Thigh: [r[0]], R_Calf: [r[1]], R_Foot: [r[2]], L_UpperArm: [.25 + sw * .75, 0, .02], R_UpperArm: [.25 - sw * .75, 0, -.02], L_Forearm: [-1.5 + sw * .25, .25, 0], R_Forearm: [-1.5 - sw * .25, -.25, 0] });
      }
      const air = Math.min(1, y * 3) * (ground ? 1 : 0); lean(m, air * .75, { L_Thigh: [-.75], L_Calf: [1.1], L_Foot: [.35], R_Thigh: [-.2], R_Calf: [.75], R_Foot: [.45], L_UpperArm: [-.35, 0, .55], R_UpperArm: [-.35, 0, -.55], L_Forearm: [-.6], R_Forearm: [-.6] });
      const s1 = Math.sin(clock * 1.7) * .05, t = W.tilt; lean(m, W.fly, { Pelvis: [0], Spine: [-.03], Spine1: [-.05], Spine2: [-.06], Neck: [-t * .35], Head: [-t * .4], L_Thigh: [-.28 + t * .25 + s1], L_Calf: [.5 - t * .3], L_Foot: [.55], R_Thigh: [-.02 + t * .05 - s1], R_Calf: [.32 - t * .15], R_Foot: [.6], L_UpperArm: [.15 + t * .35, 0, .55 - t * .25 + s1], R_UpperArm: [.15 + t * .35, 0, -.55 + t * .25 - s1], L_Forearm: [-.35 + t * .25], R_Forearm: [-.35 + t * .25] });
      lean(m, W.hang, { Spine: [0], Spine1: [0], Spine2: [-.05], Neck: [.05], Head: [.12], L_Thigh: [-.45 + s1 * 2], L_Calf: [.55], L_Foot: [.4], R_Thigh: [-.3 - s1 * 2], R_Calf: [.6], R_Foot: [.4] }); reach(m, W.hang, 'L', V.set(.42, .55, .3).normalize(), V2.set(-.16, 1, .02).normalize()); reach(m, W.hang, 'R', V.set(-.42, .55, .3).normalize(), V2.set(.16, 1, .02).normalize());
      lean(m, W.seat, { Pelvis: [0], Spine: [0], Spine1: [0], Spine2: [0], Neck: [0], Head: [0], L_Thigh: [-1.5], L_Calf: [1.45], L_Foot: [0], R_Thigh: [-1.5], R_Calf: [1.45], R_Foot: [0], L_UpperArm: [-.35], R_UpperArm: [-.35], L_Forearm: [-1.1], R_Forearm: [-1.1] });
      const up = (aim ?? 0) + W.tilt; if (W.aim > .002) { V.set(-.06, Math.sin(up), Math.cos(up)).normalize(); reach(m, W.aim, 'R', V); lean(m, W.aim, { R_Clavicle: [0, 0, 0] }); }
      // Kaki yang paling rendah menapak; saat berlari kedua kaki sempat lepas dari tanah di antara dua tapak.
      m.inner.rotation.set(0, Math.PI, 0); m.inner.position.set(0, 0, 0); m.inner.updateMatrixWorld(true); let low = 9; m.foot.forEach(([f, h]) => { low = Math.min(low, f.getWorldPosition(V).y - h); });
      const h = ground ? Math.max(-low, -.05 - (1 - W.run) * .5) * (1 - air) : -W.seat * .2; m.inner.position.y = y + h; m.inner.position.z = W.seat * .13;
      if (W.tilt > .002) { m.inner.rotation.set(-W.tilt, Math.PI, 0, 'XYZ'); m.inner.position.y += 1 - Math.cos(W.tilt); m.inner.position.z += Math.sin(W.tilt); }
      m.inner.updateMatrixWorld(true);
      if (W.aim > .002) { hand.quaternion.setFromAxisAngle(X, Math.PI / 2 + (aim ?? 0)); b.R_Finger1.getWorldPosition(V); hand.position.copy(V).add(V2.set(0, .55, -.07).applyQuaternion(hand.quaternion)); }
    },
    dispose() { gone = true; spare?.dispose(); g.traverse(o => { o.geometry?.dispose(); const u = o.material?.uniforms; if (u?.foto) [u.foto, u.serat, u.kasar].forEach(t => t.value?.dispose()); o.material?.map?.dispose?.(); o.material?.dispose?.(); o.skeleton?.dispose?.(); }); }
  };
}
