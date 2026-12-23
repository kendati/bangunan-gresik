const R = 600, FLOOR = 300; // jarak dinding dan tinggi mata dalam piksel; ikon di dinding tampak seukuran ikon biasa
export const isFlat = s => ['lantai', 'dinding'].includes(s.style?.mode);

/** Letak benda di ruang CSS 3D dengan kamera di titik nol. */
export function placeFlat({ pitch, yaw, style }) {
  const turn = `rotateY(${-yaw}deg)`;
  if (style.mode === 'lantai') {
    const up = pitch > 0, p = Math.max(5, Math.abs(pitch)) * Math.PI / 180;
    return `${turn} translate3d(0,${up ? -FLOOR : FLOOR}px,${-FLOOR / Math.tan(p)}px) rotateX(${up ? -90 : 90}deg)`;
  }
  // Dinding berdiri tegak. Dekat langit-langit atau tanah, bidang itu akan sangat jauh, jadi di sana benda menghadap kamera.
  return Math.abs(pitch) > 60 ? `${turn} rotateX(${-pitch}deg) translateZ(${-R}px)` : `${turn} translate3d(0,${-R * Math.tan(pitch * Math.PI / 180)}px,${-R}px)`;
}
export const focal = (hfov, w) => w / 2 / Math.tan(hfov * Math.PI / 360);

/** Lapisan benda yang menempel di lantai atau dinding, sama untuk Pannellum dan Kuula. `view` mengembalikan arah kamera, atau kosong untuk menyembunyikannya. */
export function flatLayer(root, view) {
  const layer = document.createElement('div'), world = document.createElement('div');
  layer.className = 'flat'; layer.append(world); root.append(layer);
  let raf = 0, last = '';
  const tick = () => {
    raf = requestAnimationFrame(tick);
    const v = view(), w = layer.clientWidth, k = v && w ? [v.pitch, v.yaw, v.hfov, w, layer.clientHeight].join() : '';
    if (k === last) return;
    last = k; layer.style.visibility = k ? '' : 'hidden';
    if (!k) return;
    const f = focal(v.hfov, w);
    layer.style.perspective = f + 'px';
    world.style.transform = `translateZ(${f}px) rotateX(${v.pitch}deg) rotateY(${v.yaw}deg)`;
    root.style.setProperty('--zoom', (Math.tan(50 * Math.PI / 180) / Math.tan(v.hfov * Math.PI / 360)).toFixed(3));
  };
  tick();
  return {
    set(els) { world.replaceChildren(...els.map(([s, el]) => { el.style.transform = placeFlat(s); return el; })); },
    destroy() { cancelAnimationFrame(raf); layer.remove(); }
  };
}
