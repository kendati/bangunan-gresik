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
const SKALA = .94, X = new T.Vector3(1, 0, 0), near = (a, b, dt, k = 9) => a + (b - a) * (1 - Math.exp(-dt * k)), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const KULIT = `#include <skinbase_vertex>
        #include <begin_vertex>
        #include <morphtarget_vertex>
        #include <skinning_vertex>`;
/** Peta bayangan satu tokoh: dilihat dari matahari di foto, dipakai untuk bayangan di tubuh dan di tanah. */
const TEDUH = `uniform highp sampler2D gelap; uniform mat4 surya; uniform float pekat;
      float sinar(vec3 s, float b, float r){ if (pekat <= 0.) return 1.; vec3 q = (surya * vec4(s, 1.)).xyz * .5 + .5; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 1.; float k = 0., a = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) * 6.283;
        for (int i = 0; i < 12; i++) { float t = a + float(i) * 2.4, e = sqrt((float(i) + .5) / 12.) * r; k += step(q.z - b, texture2D(gelap, q.xy + vec2(cos(t), sin(t)) * e).r); } return k / 12.; }`;
/** Bahan kulit dan kain: warna, serat, dan kilap dari tekstur; cahaya dari foto 360 di sekelilingnya. */
function cloth(m, jenis, bayang) {
  const tex = t => { if (t) { t.colorSpace = ''; t.anisotropy = 8; t.needsUpdate = true; } return { value: t }; };
  return new T.ShaderMaterial({ uniforms: { ...sky, ...bayang, foto: tex(m.map), serat: tex(m.normalMap), kasar: tex(m.roughnessMap) },
    vertexShader: `varying vec2 u; varying vec3 n, w, s; // w: letak terhadap kamera, supaya tetap teliti jauh dari titik nol dunia
      #include <morphtarget_pars_vertex>
      #include <skinning_pars_vertex>
      void main(){
        #include <beginnormal_vertex>
        ${KULIT}
        #include <skinnormal_vertex>
        u = uv; s = transformed; n = mat3(modelMatrix) * objectNormal; vec4 q = modelViewMatrix * vec4(transformed, 1.); w = transpose(mat3(viewMatrix)) * q.xyz; gl_Position = projectionMatrix * q; }`,
    fragmentShader: `uniform sampler2D env, foto, serat, kasar; uniform float rot, power; uniform vec3 sun; varying vec2 u; varying vec3 n, w, s;
      ${TEDUH}
      vec3 at(vec3 d, float l){ vec3 c = textureLod(env, vec2((atan(d.x, -d.z) - rot) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.1415927 + .5), l).rgb; return c * c; }
      float acak(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float bintik(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(acak(i), acak(i + vec2(1., 0.)), f.x), mix(acak(i + vec2(0., 1.)), acak(i + 1.), f.x), f.y); }
      void main(){
        vec3 V = normalize(-w), G = normalize(n), px = dFdx(w), py = dFdy(w), b = texture2D(foto, u).rgb; vec2 ux = dFdx(u), uy = dFdy(u); float kulit = ${jenis === 'head' ? 'smoothstep(.03, .16, b.r - b.b) * smoothstep(.2, .34, b.r)' : '0.'}; b *= b;
        vec3 a1 = cross(py, G), a2 = cross(G, px), t = a1 * ux.x + a2 * uy.x, v = a1 * ux.y + a2 * uy.y; float k = max(dot(t, t), dot(v, v)); vec3 m = texture2D(serat, u).xyz * 2. - 1.; m.xy *= ${jenis === 'body' ? '1.45' : '1.15'};
        float r = clamp(texture2D(kasar, u).g, .3, 1.), rapat = length(fwidth(u)); // pori dan tenunan hanya digambar dari dekat, supaya tidak berkerlip dari jauh
        ${jenis === 'body' ? 'float dekat = 1. - smoothstep(.0004, .0011, rapat); if (dekat > 0.) { vec2 c = u * 2600.; float anyam = sin(c.x) * sin(c.y); m.xy += dekat * .16 * vec2(cos(c.x) * sin(c.y), sin(c.x) * cos(c.y)); b *= 1. + dekat * .1 * anyam; } r = max(r, .62);'
          : jenis === 'head' ? 'float dekat = (1. - smoothstep(.0005, .0014, rapat)) * kulit; if (dekat > 0.) { vec2 c = u * 620.; float o = bintik(c), e = .35; m.xy += dekat * .5 * vec2(o - bintik(c + vec2(e, 0.)), o - bintik(c + vec2(0., e))); b *= 1. - dekat * .1 * smoothstep(.62, .95, o); }' : ''}
        vec3 N = k > 0. ? normalize((t * m.x + v * m.y) * inversesqrt(k) + G * max(.2, m.z)) : G; float nv = max(.05, dot(N, V)), nl = dot(N, sun), buka = sinar(s, .006 + .012 * (1. - max(0., dot(G, sun))), .004);
        vec3 kena = mix(vec3(max(0., nl)), vec3(clamp(nl * .74 + .26, 0., 1.), clamp(nl * .88 + .12, 0., 1.), max(0., nl)), kulit) * mix(vec3(buka), vec3(sqrt(buka), buka, buka), kulit * .6); // cahaya merembes kemerahan di kulit
        vec3 dif = at(N, 5.5) * .45 + at(normalize(N + vec3(0., .8, 0.)), 6.) * .35 + at(normalize(N + vec3(.6, 0., .6)), 6.) * .1 + at(normalize(N - vec3(.6, 0., .6)), 6.) * .1 + vec3(.05, .054, .06);
        float teduh = mix(.58, 1., smoothstep(-.9, .5, N.y)) * mix(.8, 1., smoothstep(0., .5, s.y)), a = r * r, h = max(0., dot(N, normalize(sun + V))), q = h * h * (a * a - 1.) + 1., g = min(4., a * a / (3.1416 * q * q) * .25 / max(.2, nv)), F = .04 + (1. - r) * .5 * pow(1. - nv, 5.);
        vec3 warm = vec3(1., .95, .86) * power, col = b * (dif * teduh * 1.15 + warm * kena * .85) + at(reflect(-V, N), 2. + r * 5.) * F * teduh + warm * max(0., nl) * buka * g * .04;
        ${jenis === 'body' ? 'col += b * dif * pow(1. - nv, 3.) * .35;' : ''} // bulu halus kain menangkap cahaya di tepi
        gl_FragColor = vec4(sqrt(col / (1. + col * .18)), 1.); }` });
}
const load = ringan => { const l = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder), url = f => new URL(`../../assets/dunia/orang/${f}.glb`, import.meta.url).href; return Promise.all([l.loadAsync(url(ringan ? 'petugas-ringan' : 'petugas')), l.loadAsync(url('gerak'))]); };

/** Langkah lari satu kaki menurut fase 0..1. Selama menapak, bola kaki mundur tepat secepat badan maju, jadi tidak meluncur. Hasil: [maju, tinggi, tunduk telapak]. */
export function stride(p, v, laju, tapak) {
  const a = v * tapak / laju / 2, ease = t => t * t * (3 - 2 * t); p = ((p % 1) + 1) % 1;
  if (p < tapak) { const t = p / tapak; return [a * (1 - 2 * t), 0, t < .2 ? -.12 * (1 - t / .2) : .75 * Math.pow(smooth(.42, 1, t), 1.4)]; }
  const t = (p - tapak) / (1 - tapak), tinggi = clamp(.12 + v * .045, 0, .5); // tumit terangkat di belakang, lutut maju, lalu telapak disiapkan mendarat
  return [-a + 2 * a * ease(clamp(t * 1.04)) + Math.sin(t * Math.PI) * .06 - (1 - t) * t * .35, tinggi * Math.pow(Math.sin(Math.PI * Math.pow(t, .72)), 1.3), t < .3 ? .75 + .55 * Math.sin(t / .3 * Math.PI / 2) : 1.3 + (-.12 - 1.3) * ease((t - .3) / .7)];
}

/** Tokoh pejalan: manusia bertulang dengan rompi DCKPKP. Tinggi 1,7 m, menghadap -z. Model Microsoft Rocketbox (MIT). `ringan` memakai versi untuk HP. */
export function avatar({ ringan = false } = {}) {
  const g = new T.Group(), hand = new T.Group(), bayang = { gelap: { value: null }, surya: { value: new T.Matrix4() }, pekat: { value: 0 } };
  const blob = new T.Mesh(new T.CircleGeometry(.42, 24).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 p; void main(){ p = position.xz / .42; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 p; void main(){ gl_FragColor = vec4(0., 0., 0., .55 * pow(max(0., 1. - length(p)), 1.3)); }' }));
  // Bidang tanah yang hanya menggambar bayangan matahari; makin jauh dari kaki makin lembut dan pudar.
  const ground = new T.Mesh(new T.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...bayang, kaki: { value: new T.Vector3() } }, vertexShader: 'varying vec3 s; void main(){ s = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 s; uniform vec3 kaki; ${TEDUH} void main(){ vec3 q = s + kaki; float d = length(q.xz); float k = (1. - sinar(vec3(q.x, 0., q.z), .002, .003 + d * .006)) * pekat * .62 * (1. - smoothstep(1.5, 5., d) * .5); if (k < .01) discard; gl_FragColor = vec4(.02, .025, .04, k); }` }));
  let man = null, spare = null, gone = false, phase = 0, clock = 0, rest = 0, face = null, spin = 0, side = 0, blink = 2, lirik = 0, lirikTo = 0, wave = -1; const W = { walk: 0, run: 0, fly: 0, hang: 0, seat: 0, aim: 0, tilt: 0, look: 0, wave: 0 }; blob.position.y = .02; ground.position.y = .012; ground.visible = false; g.add(blob, ground, hand);
  if (!sky.env.value) light();
  const dark = new T.Scene(), eye = new T.OrthographicCamera(), target = new T.WebGLRenderTarget(ringan ? 512 : 1024, ringan ? 512 : 1024, { depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType), minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  const flat = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { surya: bayang.surya }, vertexShader: `uniform mat4 surya;
      #include <skinning_pars_vertex>
      void main(){
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        gl_Position = surya * vec4(transformed, 1.); }`, fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }' });
  const ready = load(ringan).then(([body, moves]) => { if (!gone) man = build(body.scene, moves.animations); }).catch(e => { console.error(e); if (gone) return; spare = simple(); g.add(spare.group); blob.visible = ground.visible = false; [...hand.children].forEach(o => spare.hand.add(o)); });

  function build(root, clips) {
    // Rangka dihitung di titik nolnya sendiri dan hanya kulitnya yang masuk ke dunia; kalau tidak, helm dan rambut saling tembus karena angka koordinatnya besar.
    const inner = new T.Group(), bones = {}, skins = []; inner.add(root);
    root.traverse(o => { if (o.isBone || /^Bip01/.test(o.name)) bones[o.name.replace(/^Bip01_?/, '') || 'root'] = o; if (o.isSkinnedMesh) { skins.push(o); o.frustumCulled = false; o.bindMode = 'detached'; o.bindMatrixInverse.identity(); const m = o.material; o.material = cloth(m, m.name.split('_').pop(), bayang); m.dispose(); } });
    const track = name => { const c = clips.find(a => a.name === name), out = { len: c.duration, rot: {}, pos: null }; c.tracks.forEach(t => { const [n, k] = t.name.split('.'), b = n.replace(/^Bip01_?/, ''); if (k === 'position') out.pos = t; else out.rot[b] = t.createInterpolant(); }); return out; };
    const idle = track('idle_breathe'), walk = track('walk'), look = track('idle_look_around'), greet = track('wave'), names = Object.keys(idle.rot).filter(n => bones[n]);
    names.forEach(n => bones[n].quaternion.fromArray(idle.rot[n].evaluate(0))); root.updateMatrixWorld(true);
    // Sikap dasar: untuk tiap tulang, simpan arah induknya supaya sudut di bawah ditulis menurut sumbu badan (x menyamping, y ke atas, z ke depan).
    const base = {}; names.forEach(n => { const b = bones[n]; base[n] = { q: b.quaternion.clone(), up: b.parent.getWorldQuaternion(new T.Quaternion()), at: b.getWorldPosition(new T.Vector3()), all: b.getWorldQuaternion(new T.Quaternion()) }; base[n].down = base[n].up.clone().invert(); });
    const turn = (n, r, out) => out.copy(base[n].down).multiply(r).multiply(base[n].up).multiply(base[n].q);
    const way = (a, b) => base[b].at.clone().sub(base[a].at).normalize(), arm = { R: [way('R_UpperArm', 'R_Forearm'), way('R_Forearm', 'R_Hand')], L: [way('L_UpperArm', 'L_Forearm'), way('L_Forearm', 'L_Hand')] };
    const p0 = bones.Pelvis.position.clone(), far = (a, b) => base[a].at.distanceTo(base[b].at), kaki = ['L', 'R'].map(s => ({ s, a: far(s + '_Thigh', s + '_Calf'), b: far(s + '_Calf', s + '_Foot'), ball: base[s + '_Toe0'].at.clone(), ankle: base[s + '_Foot'].at.clone().sub(base[s + '_Toe0'].at), q: base[s + '_Foot'].all, x: base[s + '_Toe0'].at.x }));
    // Clip jalan membawa badan maju; geseran itu dibuang karena posisinya diatur dunia.
    const wp = walk.pos, a0 = wp.values.slice(0, 3), a1 = wp.values.slice(-3), step = wp.createInterpolant(), pace = Math.hypot(...a0.map((v, i) => a1[i] - v)) / walk.len;
    const m = { inner, bones, names, base, idle, walk, look, greet, turn, arm, p0, kaki, step, a0, a1, pace, head: skins.find(o => o.morphTargetDictionary && Object.keys(o.morphTargetDictionary).length), shift: 0 };
    // Fase saat kaki kiri paling depan, supaya jalan dan lari berpindah tanpa kaki bersilang.
    let best = -9; for (let i = 0; i < 48; i++) { names.forEach(n => walk.rot[n] && bones[n].quaternion.fromArray(walk.rot[n].evaluate(i / 48 * walk.len))); root.updateMatrixWorld(true); const z = bones.L_Toe0.getWorldPosition(V).z - bones.Pelvis.getWorldPosition(V2).z; if (z > best) { best = z; m.shift = i / 48; } }
    skins.forEach(o => { o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1); g.add(o); const d = new T.SkinnedMesh(o.geometry, flat); d.bindMode = 'detached'; d.bind(o.skeleton, o.bindMatrix); d.bindMatrixInverse.identity(); d.frustumCulled = false; dark.add(d); });
    ground.visible = true; return m;
  }
  const E = new T.Euler(), R = new T.Quaternion(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), Q3 = new T.Quaternion(), V = new T.Vector3(), V2 = new T.Vector3(), A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), D = new T.Vector3(), goal = [0, 1].map(() => ({ ball: new T.Vector3(), q: new T.Quaternion() }));
  /** Sudut sendi (x, y, z) dalam radian menurut sumbu badan; x negatif mengayun ke depan. */
  const lean = (m, w, sudut) => { if (w < .002) return; for (const n in sudut) { const a = sudut[n]; m.turn(n, R.setFromEuler(E.set(a[0], a[1] || 0, a[2] || 0)), Q); m.bones[n].quaternion.slerp(Q, w); } };
  /** Menambah putaran di atas gerak yang sedang berjalan. */
  const extra = (m, n, x, y, z) => { m.turn(n, R.setFromEuler(E.set(x, y, z)), Q).multiply(Q2.copy(m.base[n].q).invert()); m.bones[n].quaternion.premultiply(Q); };
  const reach = (m, w, s, dir, dir2 = dir) => { if (w < .002) return; const a = m.arm[s]; Q2.setFromUnitVectors(a[0], dir); m.turn(s + '_UpperArm', Q2, Q); m.bones[s + '_UpperArm'].quaternion.slerp(Q, w); R.setFromUnitVectors(a[1], dir2); m.turn(s + '_Forearm', Q2.invert().multiply(R), Q); m.bones[s + '_Forearm'].quaternion.slerp(Q, w); };
  const aimBone = (b, from, to) => { b.getWorldQuaternion(Q); Q2.setFromUnitVectors(from.normalize(), to.normalize()).multiply(Q); b.parent.getWorldQuaternion(Q3).invert(); b.quaternion.copy(Q3.multiply(Q2)); b.updateWorldMatrix(false, true); };
  /** Meletakkan kaki tepat di sasarannya dengan menekuk paha dan lutut. */
  function plant(m, i) {
    const k = m.kaki[i], b = m.bones, t = goal[i], paha = b[k.s + '_Thigh'], betis = b[k.s + '_Calf'], foot = b[k.s + '_Foot'];
    B.copy(k.ankle).applyQuaternion(Q.copy(t.q).multiply(Q2.copy(k.q).invert())).add(t.ball); paha.getWorldPosition(A); D.copy(B).sub(A); const l = Math.min(D.length(), (k.a + k.b) * .999); D.normalize();
    const c = clamp((k.a * k.a + l * l - k.b * k.b) / (2 * k.a * l), -1, 1); betis.getWorldPosition(C).sub(A); V.set(k.x * .25, 0, 1); V.addScaledVector(D, -V.dot(D)).normalize(); V2.copy(D).multiplyScalar(c * k.a).addScaledVector(V, Math.sqrt(1 - c * c) * k.a); // lutut selalu ke depan
    aimBone(paha, C, V.copy(V2)); betis.getWorldPosition(A); foot.getWorldPosition(C).sub(A); aimBone(betis, C, V.copy(B).sub(A)); betis.getWorldQuaternion(Q3).invert(); foot.quaternion.copy(Q3.multiply(t.q)); foot.updateWorldMatrix(false, true);
  }

  return {
    group: g, hand, ready, light,
    /** Melambaikan tangan sekali. */
    wave() { if (man && wave < 0) wave = 0; },
    /** v laju dalam m/detik, y tinggi lompatan, aim sudut tembak, sikap 'duduk' (kursi lontar) atau 'gantung' (parasut). */
    step(dt, v, y, fly = false, aim = null, sikap = null) {
      if (spare) { spare.step(dt, v, y, fly, aim); return; }
      blob.scale.setScalar(1.25 / (1 + y)); blob.visible = y < 12; if (!man) return;
      const m = man, b = m.bones, onFoot = !fly && !sikap; v /= SKALA; clock += dt; rest = v < .15 && onFoot ? rest + dt : 0;
      const dir = g.rotation.y, d = face === null ? 0 : Math.atan2(Math.sin(dir - face), Math.cos(dir - face)); face = dir; spin = near(spin, dt > 0 ? clamp(d / dt, -7, 7) : 0, dt, 8); const putar = onFoot && v < .3 ? clamp(Math.abs(spin) * .6 - .15) : 0; // berputar di tempat memakai langkah kecil
      W.walk = near(W.walk, onFoot && v > .1 ? 1 : putar, dt, 9); W.run = near(W.run, onFoot ? smooth(2.3, 3.7, v) : 0, dt, 8); W.fly = near(W.fly, fly && !sikap ? 1 : 0, dt, 6); W.hang = near(W.hang, sikap === 'gantung' ? 1 : 0, dt, 6); W.seat = near(W.seat, sikap === 'duduk' ? 1 : 0, dt, 20); W.aim = near(W.aim, aim !== null ? 1 : 0, dt, 12); W.tilt = near(W.tilt, fly && !sikap ? Math.min(1.05, v * .1) : 0, dt, 5);
      W.look = near(W.look, rest > 5 && (rest - 5) % 13 < 4.6 && wave < 0 ? 1 : 0, dt, 3); if (wave >= 0 && (wave += dt) > m.greet.len - .25) wave = -1; W.wave = near(W.wave, wave >= 0 ? 1 : 0, dt, 7);
      // Irama langkah mengikuti laju; panjang langkahnya disesuaikan supaya telapak tidak meluncur.
      const jalan = clamp(.55 + v * .42, .7, 1.5) / m.walk.len, lari = clamp(1.05 + v * .1, 1.3, 1.95), tapak = clamp(.42 - v * .022, .22, .36), laju = jalan + (lari - jalan) * W.run; phase = (phase + dt * laju * (v > .1 ? 1 : putar)) % 1;
      const ti = clock % m.idle.len, tw = phase * m.walk.len, tl = clamp((rest - 5) % 13, 0, m.look.len - .01), tg = clamp(wave < 0 ? m.greet.len : wave, 0, m.greet.len - .01);
      for (const n of m.names) { const q = b[n].quaternion.fromArray(m.idle.rot[n].evaluate(ti)); if (W.look > .002 && m.look.rot[n]) q.slerp(Q.fromArray(m.look.rot[n].evaluate(tl)), W.look); if (W.walk > .002 && m.walk.rot[n]) q.slerp(Q.fromArray(m.walk.rot[n].evaluate(tw)), W.walk); }
      b.Pelvis.position.copy(m.p0); if (W.walk > .002) { const s = m.step.evaluate(tw); V.set(...[0, 1, 2].map(i => s[i] - m.a0[i] - (m.a1[i] - m.a0[i]) * phase)); b.Pelvis.position.addScaledVector(V, W.walk); }
      const p = phase - m.shift, ayun = Math.cos((p - .04) * Math.PI * 2), kuat = clamp(v / 8, .45, 1);
      lean(m, W.run, { Pelvis: [.04 + kuat * .08, -ayun * .12, 0], Spine: [.03 + kuat * .06, ayun * .11, 0], Spine1: [.05, ayun * .11, 0], Spine2: [.03, ayun * .1, 0], Neck: [-.08, -ayun * .1, 0], Head: [-.08 - kuat * .06, -ayun * .1, 0], L_UpperArm: [.22 + ayun * .8 * kuat, 0, .05], R_UpperArm: [.22 - ayun * .8 * kuat, 0, -.05], L_Forearm: [-1.45 + ayun * .3, .3, 0], R_Forearm: [-1.45 - ayun * .3, -.3, 0] });
      const s1 = Math.sin(clock * 1.7) * .05, t = W.tilt; lean(m, W.fly, { Pelvis: [0], Spine: [-.03], Spine1: [-.05], Spine2: [-.06], Neck: [-t * .35], Head: [-t * .4], L_Thigh: [-.28 + t * .25 + s1], L_Calf: [.5 - t * .3], L_Foot: [.55], R_Thigh: [-.02 + t * .05 - s1], R_Calf: [.32 - t * .15], R_Foot: [.6], L_UpperArm: [.15 + t * .35, 0, .55 - t * .25 + s1], R_UpperArm: [.15 + t * .35, 0, -.55 + t * .25 - s1], L_Forearm: [-.35 + t * .25], R_Forearm: [-.35 + t * .25] });
      lean(m, W.hang, { Spine: [0], Spine1: [0], Spine2: [-.05], Neck: [.05], Head: [.12], L_Thigh: [-.45 + s1 * 2], L_Calf: [.55], L_Foot: [.4], R_Thigh: [-.3 - s1 * 2], R_Calf: [.6], R_Foot: [.4] }); reach(m, W.hang, 'L', V.set(.42, .55, .3).normalize(), V2.set(-.16, 1, .02).normalize()); reach(m, W.hang, 'R', V.set(-.42, .55, .3).normalize(), V2.set(.16, 1, .02).normalize());
      lean(m, W.seat, { Pelvis: [0], Spine: [0], Spine1: [0], Spine2: [0], Neck: [0], Head: [0], L_Thigh: [-1.5], L_Calf: [1.45], L_Foot: [0], R_Thigh: [-1.5], R_Calf: [1.45], R_Foot: [0], L_UpperArm: [-.35], R_UpperArm: [-.35], L_Forearm: [-1.1], R_Forearm: [-1.1] });
      if (W.wave > .002) for (const n of m.names) if (/R_(Clav|Upper|Fore|Hand|Finger)|Head|Neck/.test(n) && m.greet.rot[n]) b[n].quaternion.slerp(Q.fromArray(m.greet.rot[n].evaluate(tg)), W.wave * (sikap ? 0 : 1));
      if (onFoot) { const belok = clamp(spin * .05, -.3, .3) * W.walk; extra(m, 'Spine1', 0, belok, 0); extra(m, 'Head', 0, belok * 1.4, 0); } // kepala dan bahu lebih dulu menoleh ke arah belokan
      const up = (aim ?? 0) + W.tilt; if (W.aim > .002) { V.set(-.06, Math.sin(up), Math.cos(up)).normalize(); reach(m, W.aim, 'R', V); lean(m, W.aim, { R_Clavicle: [0, 0, 0] }); }

      // Kaki: sasaran telapak dihitung dulu, lalu paha dan lutut mengikutinya.
      m.inner.rotation.set(0, 0, 0); m.inner.position.set(0, 0, 0); m.inner.scale.setScalar(1); const langkah = onFoot ? clamp(Math.max(W.walk, W.run)) : 0; m.inner.updateMatrixWorld(true);
      if (langkah > .002) {
        const s = v / (jalan * m.walk.len * m.pace), kecil = v < .3 ? .25 : s;
        m.kaki.forEach((k, i) => {
          const o = goal[i], toe = b[k.s + '_Toe0'].getWorldPosition(V); b[k.s + '_Foot'].getWorldQuaternion(o.q); const nol = b.Pelvis.position.z; o.ball.set(toe.x + (k.x - toe.x) * .3, Math.max(k.ball.y, toe.y), nol + (toe.z - nol - k.ball.z) * (1 + (kecil - 1) * W.walk) + k.ball.z);
          if (W.run > .002) { const [z, h, tunduk] = stride(p + i * .5, v, lari, tapak); D.set(k.x * .62, k.ball.y + h, z + .06); o.ball.lerp(D, W.run); Q.setFromAxisAngle(X, tunduk).multiply(k.q); o.q.slerp(Q, W.run); }
        });
        // Panggul turun secukupnya supaya kedua kaki sampai, dan naik turun mengikuti langkah lari.
        b.Pelvis.position.y -= W.run * (.045 + .035 * Math.cos((p - tapak / 2) * Math.PI * 4)); let turun = 0; m.inner.updateMatrixWorld(true);
        m.kaki.forEach((k, i) => { const o = goal[i]; if (W.run > .5 && o.ball.y > k.ball.y + .04) return; B.copy(k.ankle).applyQuaternion(Q.copy(o.q).multiply(Q2.copy(k.q).invert())).add(o.ball); b[k.s + '_Thigh'].getWorldPosition(A); const l = (k.a + k.b) * .992, r = Math.min(l * .95, Math.hypot(B.x - A.x, B.z - A.z)); turun = Math.max(turun, A.y - B.y - Math.sqrt(l * l - r * r)); });
        side = near(side, Math.min(.2, turun), dt, 11); b.Pelvis.position.y -= side; m.inner.updateMatrixWorld(true); plant(m, 0); plant(m, 1);
      } else side = 0;
      const air = clamp(y * 3) * (onFoot ? 1 : 0); lean(m, air * .75, { L_Thigh: [-.75], L_Calf: [1.1], L_Foot: [.35], R_Thigh: [-.2], R_Calf: [.75], R_Foot: [.45], L_UpperArm: [-.35, 0, .55], R_UpperArm: [-.35, 0, -.55], L_Forearm: [-.6], R_Forearm: [-.6] });
      for (const [h, k] of [['R', Math.max(W.run * .5, W.aim, W.hang)], ['L', Math.max(W.run * .5, W.hang)]]) if (k > .01) for (const f of [0, 1, 2, 3, 4]) for (const j of ['', '1', '2']) { const o = b[`${h}_Finger${f}${j}`]; if (o) o.quaternion.multiply(Q.setFromAxisAngle(V.set(0, 0, 1), (f ? .85 : .3) * k)); } // jari mengepal saat lari dan menggenggam gagang

      // Wajah: berkedip, melirik, dan tersenyum saat melambai.
      if (m.head) {
        blink -= dt; if (blink < -.16) blink = Math.random() < .15 ? .12 : 1.8 + Math.random() * 3.8; if (Math.random() < dt * .55) lirikTo = Math.random() < .45 ? 0 : (Math.random() - .5) * 1.1; lirik = near(lirik, lirikTo, dt, 26);
        const i = m.head.morphTargetInfluences, x = m.head.morphTargetDictionary, k = blink < 0 ? Math.sin(-blink / .16 * Math.PI) : 0; i[x.EyeBlinkLeft] = i[x.EyeBlinkRight] = k; const ki = Math.max(0, lirik), ka = Math.max(0, -lirik); i[x.EyeLookOutLeft] = i[x.EyeLookInRight] = ki; i[x.EyeLookInLeft] = i[x.EyeLookOutRight] = ka; i[x.MouthSmileLeft] = i[x.MouthSmileRight] = .08 + W.wave * .6; i[x.BrowInnerUp] = .1 + W.wave * .35;
      }
      m.inner.scale.setScalar(SKALA); m.inner.rotation.set(-W.tilt, Math.PI, 0); m.inner.position.set(0, y - W.seat * .07 + (1 - Math.cos(W.tilt)), W.seat * .13 + Math.sin(W.tilt));
      if (onFoot) m.inner.rotation.z = clamp(-spin * v * .012, -.16, .16); m.inner.updateMatrixWorld(true); // badan miring ke dalam tikungan
      if (W.aim > .002) { hand.quaternion.setFromAxisAngle(X, Math.PI / 2 + (aim ?? 0)); b.R_Finger1.getWorldPosition(V); hand.position.copy(V).add(V2.set(0, .55, -.07).applyQuaternion(hand.quaternion)); }
      // Kamera bayangan mengikuti tokoh dari arah matahari foto.
      const L = V.copy(sky.sun.value).applyAxisAngle(V2.set(0, 1, 0), -dir), r = 1.45, k = clamp((sky.power.value - .42) / .7); bayang.pekat.value = k * clamp(1.4 - y * .06); eye.left = eye.bottom = -r; eye.right = eye.top = r; eye.near = .1; eye.far = 60; eye.position.set(0, y + .9, 0).addScaledVector(L, 4); eye.up.set(0, 1, 0); eye.lookAt(0, y + .9, 0); eye.updateMatrixWorld(true); eye.updateProjectionMatrix(); bayang.surya.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
      const jatuh = Math.min(40, (y + .9) / L.y); ground.visible = bayang.pekat.value > .01 && y < 20; ground.position.set(-L.x * jatuh, .012, -L.z * jatuh); ground.material.uniforms.kaki.value.set(ground.position.x, 0, ground.position.z);
    },
    /** Menggambar peta bayangan; dipanggil sebelum adegan digambar. */
    shadow(renderer) { if (!man || !g.visible || bayang.pekat.value <= .01) return; bayang.gelap.value = null; const old = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.clear(); renderer.render(dark, eye); renderer.setRenderTarget(old); bayang.gelap.value = target.depthTexture; },
    dispose() { gone = true; spare?.dispose(); target.depthTexture?.dispose(); target.dispose(); flat.dispose(); g.traverse(o => { o.geometry?.dispose(); const u = o.material?.uniforms; if (u?.foto) [u.foto, u.serat, u.kasar].forEach(t => t.value?.dispose()); o.material?.map?.dispose?.(); o.material?.dispose?.(); o.skeleton?.dispose?.(); }); }
  };
}
