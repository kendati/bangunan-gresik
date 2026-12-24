import * as T from '../../vendor/three.min.js';
const MAX = 6000, JET = 24, ROCKET = 34, COLORS = [[1, .82, .25], [1, .35, .3], [.35, .75, 1], [.5, 1, .5], [1, .5, .95], [1, 1, .95]];
const rnd = (a, b) => a + Math.random() * (b - a);

/** Suara dibuat langsung di browser, tanpa berkas audio. */
function sounds() {
  let A, noise, out, motor; const ctx = () => { A ||= new AudioContext(); if (A.state === 'suspended' && !document.hidden) A.resume(); if (!out) { out = A.createDynamicsCompressor(); out.connect(A.destination); }
        if (!noise) { noise = A.createBuffer(1, A.sampleRate, A.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return A.currentTime; };
  // Tiap lapisan: jenis saringan (atau 'nada'), frekuensi awal dan akhir, kuat, lama, jeda.
  const KIND = { launch: [['bandpass', 500, 2600, .16, .5]], boom: [['lowpass', 900, 60, .5, 1.1]], water: [['highpass', 1800, 2600, .05, .16]],
    missile: [['bandpass', 300, 2400, .5, .5], ['lowpass', 2200, 260, .5, 1.9, .15]], blast: [['highpass', 1400, 300, .35, .14], ['lowpass', 1500, 45, 1.3, 2.4], ['lowpass', 190, 32, 1.4, 4], ['nada', 82, 24, 1.1, 1.5]],
    eject: [['lowpass', 2600, 120, .8, .5], ['bandpass', 900, 300, .4, 1.5, .1]], chute: [['bandpass', 260, 900, .5, .45], ['lowpass', 700, 120, .4, .5, .3]] };
  const self = { mute: false,
    play(kind, loud = 1) {
      if (self.mute) return;
      try {
        const t0 = ctx();
        KIND[kind].forEach(([type, f0, f1, vol, len, late = 0]) => {
          const t = t0 + late, g = A.createGain(); g.gain.setValueAtTime(vol * loud, t); g.gain.exponentialRampToValueAtTime(.001, t + len); g.connect(out);
          if (type === 'nada') { const o = A.createOscillator(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); o.connect(g); o.start(t); o.stop(t + len); return; }
          const s = A.createBufferSource(), f = A.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
          s.connect(f).connect(g); s.start(t, Math.random() * .4); s.stop(t + len);
        });
      } catch { /* tanpa suara pun alatnya tetap jalan */ }
    },
    /** Deru mesin jet yang terus menyala; 0 mematikannya. */
    engine(k) {
      if (self.mute) k = 0; if (!k && !motor) return;
      try {
        const t = ctx();
        if (!motor) { const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(), o = A.createOscillator(), w = A.createGain(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; g.gain.value = w.gain.value = 0; o.type = 'triangle'; s.connect(f).connect(g).connect(out); o.connect(w).connect(out); s.start(); o.start(); motor = { f, g, o, w }; }
        motor.g.gain.setTargetAtTime(k * .3, t, .15); motor.f.frequency.setTargetAtTime(260 + k * 900, t, .2); motor.w.gain.setTargetAtTime(k * .012, t, .15); motor.o.frequency.setTargetAtTime(900 + k * 1100, t, .3);
      } catch { /* sama seperti di atas */ }
    },
    rest(b) { if (A) b ? A.suspend() : A.resume(); }, dispose: () => A?.close() };
  return self;
}

/** Pistol kembang api dan pistol air. `wall(x, y, z)` memberi tahu apakah sebuah titik sudah menyentuh dinding foto. */
export function tools(scene, wall) {
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 4), size = new Float32Array(MAX), p = Array.from({ length: MAX }, () => ({ life: 0 })), sound = sounds();
  const g = new T.BufferGeometry(), attr = (n, a, k) => { const b = new T.BufferAttribute(a, k); b.usage = 35048; g.setAttribute(n, b); return b; }, bufs = [attr('position', pos, 3), attr('warna', col, 4), attr('besar', size, 1)];
  // Alfa negatif berarti cahaya: menambah terang, bukan menutupi.
  const mat = new T.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, uniforms: { px: { value: 600 } },
    vertexShader: 'attribute vec4 warna; attribute float besar; uniform float px; varying vec4 w; void main(){ w = warna; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(besar * px / max(.1, -m.z), 0., 64.); }',
    fragmentShader: 'varying vec4 w; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; float a = abs(w.a) * (1. - r * r); gl_FragColor = vec4((w.rgb + (1. - r) * (w.a < 0. ? .1 : .3)) * a, w.a < 0. ? a * .6 : a); }' });
  const cloud = new T.Points(g, mat); cloud.frustumCulled = false; scene.add(cloud);
  const wetGeo = new T.CircleGeometry(1, 14).rotateX(-Math.PI / 2), wet = Array.from({ length: 40 }, () => { const m = new T.Mesh(wetGeo, new T.MeshBasicMaterial({ color: 0x0a1420, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); return m; });
  let next = 0, puddle = 0, wait = 0, hush = 0, rockets = [];
  const spawn = (x, y, z, vx, vy, vz, life, c, s, kind, drag, fall) => { Object.assign(p[next], { x, y, z, vx, vy, vz, life, max: life, c, s, kind, drag, fall }); next = (next + 1) % MAX; };
  function burst(r) {
    sound.play('boom'); const c = COLORS[Math.floor(rnd(0, 6))], c2 = COLORS[Math.floor(rnd(0, 6))], n = 300, v = rnd(8, 11) * r.scale;
    for (let i = 0; i < n; i++) { const u = rnd(-1, 1), a = rnd(0, Math.PI * 2), q = Math.sqrt(1 - u * u), k = v * rnd(.85, 1.05) * (i % 4 ? 1 : .5); spawn(r.x, r.y, r.z, Math.cos(a) * q * k, u * k + 1, Math.sin(a) * q * k, rnd(1.1, 2), i % 4 ? c : c2, .17 * r.scale, 'api', 1.1, 3); }
  }
  return {
    sound, set px(v) { mat.uniforms.px.value = v; },
    /** Tembakkan alat dari `o` ke arah `d`. Dipanggil tiap gambar selama tombol ditahan. */
    fire(kind, o, d, dt, scale) {
      wait -= dt;
      if (kind === 'api') { if (wait > 0) return; wait = .45; sound.play('launch'); rockets.push({ x: o.x, y: o.y, z: o.z, vx: d.x * ROCKET * scale, vy: d.y * ROCKET * scale + 3, vz: d.z * ROCKET * scale, t: rnd(.75, 1.05), scale }); if (rockets.length > 8) burst(rockets.shift()); return; }
      if ((hush -= dt) <= 0) { sound.play('water'); hush = .11; }
      const n = Math.max(1, Math.round(dt * 380)); for (let i = 0; i < n; i++) { const e = () => rnd(-.35, .35), t = i / n * dt; spawn(o.x + d.x * JET * t, o.y + d.y * JET * t, o.z + d.z * JET * t, d.x * JET + e(), d.y * JET + e() + 1.2, d.z * JET + e(), 3, [.72, .88, 1], rnd(.07, .12), 'air', .15, 9.8); }
    },
    ready() { wait = 0; },
    step(dt) {
      rockets = rockets.filter(r => { r.t -= dt; r.vy -= 4 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt; for (let i = 0; i < 3; i++) spawn(r.x, r.y, r.z, rnd(-.6, .6), rnd(-1, .2), rnd(-.6, .6), rnd(.2, .5), COLORS[0], .09 * r.scale, 'api', 1, 2); if (r.t > 0 && r.y > .2 && !wall(r.x, r.y, r.z)) return true; r.x -= r.vx * dt; r.z -= r.vz * dt; r.y = Math.max(.3, r.y); burst(r); return false; });
      p.forEach((q, i) => {
        if (q.life <= 0) { size[i] = 0; return; }
        q.life -= dt; const k = Math.max(0, 1 - q.drag * dt); q.vx *= k; q.vz *= k; q.vy = q.vy * k - q.fall * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        if (q.kind === 'air' && (q.y < .02 || wall(q.x, q.y, q.z))) {
          if (q.y < .02 && i % 6 === 0) { const m = wet[puddle = (puddle + 1) % wet.length]; m.position.set(q.x, .03, q.z); m.scale.setScalar(rnd(.12, .3)); m.material.opacity = .34; m.visible = true; }
          Object.assign(q, { kind: 'cipratan', vx: rnd(-1.4, 1.4), vy: rnd(.6, 2), vz: rnd(-1.4, 1.4), life: .28, max: .28, s: .045, y: Math.max(.03, q.y) });
        } else if (q.y < .02) { q.y = .02; q.vy = 0; }
        const a = Math.max(0, q.life / q.max), hot = q.kind === 'api' || q.kind === 'bara', k3 = i * 3, k4 = i * 4;
        if (q.kind === 'api' && q.max > 1 && Math.random() < dt * 22) spawn(q.x, q.y, q.z, 0, -.3, 0, .55, q.c, q.s * .55, 'bara', 0, .6); // ekor bara
        pos[k3] = q.x; pos[k3 + 1] = q.y; pos[k3 + 2] = q.z; col[k4] = q.c[0]; col[k4 + 1] = q.c[1]; col[k4 + 2] = q.c[2]; col[k4 + 3] = hot ? -Math.min(1, a * 1.8) * (a < .4 && Math.random() < .3 ? .3 : 1) : .75; size[i] = q.life > 0 ? q.s : 0;
      });
      bufs.forEach(b => { b.needsUpdate = true; }); wet.forEach(m => { if (m.visible && (m.material.opacity -= dt * .06) <= 0) m.visible = false; });
    },
    dispose() { sound.dispose(); }
  };
}
/** Bentuk pistol di tangan tokoh; laras mengikuti arah lengan (ke bawah sumbu y). */
export function gun(kind) {
  const g = new T.Group(), add = (geo, c, x, y, z) => { const m = new T.Mesh(geo, new T.MeshLambertMaterial({ color: c })); m.position.set(x, y, z); g.add(m); };
  if (kind === 'api') { add(new T.CylinderGeometry(.045, .045, .36, 12), 0xd7263d, 0, -.2, 0); add(new T.CylinderGeometry(.052, .052, .05, 12), 0xf7c21a, 0, -.36, 0); add(new T.BoxGeometry(.05, .07, .15), 0x26303f, 0, -.05, .07); }
  else { add(new T.BoxGeometry(.07, .3, .09), 0x19a0e0, 0, -.18, 0); add(new T.CylinderGeometry(.02, .03, .1, 10), 0xff8a1f, 0, -.37, 0); add(new T.CylinderGeometry(.06, .06, .16, 12), 0x8fe0ff, 0, -.12, -.09); add(new T.BoxGeometry(.05, .07, .15), 0xff8a1f, 0, -.05, .07); }
  return g;
}
