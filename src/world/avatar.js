import * as T from '../../vendor/three.min.js';
/** Tulisan di atas bidang tembus pandang, dipakai di tas dan dada tokoh. */
function label(text, w, h, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const x = c.getContext('2d');
  x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 ${c.height}px "Plus Jakarta Sans", Arial, sans-serif`; const k = 500 / x.measureText(text).width; x.translate(256, c.height / 2); x.scale(k, Math.min(1.3 * k, 1)); x.fillText(text, 0, c.height * .05);
  const t = new T.Texture(c); t.anisotropy = 4; t.needsUpdate = true;
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
}
/** Tokoh pejalan dari bentuk sederhana, warna mengikuti logo JESIKA. Tingginya 1,7 m, menghadap -z. */
export function avatar() {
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
