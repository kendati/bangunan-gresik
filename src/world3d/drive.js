import { KIND, RODA2 } from './traffic.js';
const { sin, cos, hypot, abs, max, min, PI, sign, atan2 } = Math, clamp = (v, a, b) => min(b, max(a, v)), sudut = a => ((a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;
/** Cara tiap kendaraan dikemudikan. top m/detik, gas dan rem m/detik², belok jari-jari putar (m), kam [jarak, tinggi, bidikan], mata [maju, tinggi, kanan], suara [nada, terang, keras], klakson nada. */
const mobil = (top, gas, belok, kam, mata, suara, klakson, rem = 9) => ({ top, gas, rem, belok, kam, mata, suara, klakson });
export const DRIVE = {
  sport: { nama: 'motor', top: 25, gas: 5.6, rem: 11, lincah: 1, kam: [5.9, 2.55, 1.35], mata: [.05, 1.42, 0], suara: [1, 1, 1], klakson: 1 },
  matic: { nama: 'motor matic', top: 18, gas: 3.5, rem: 8.5, lincah: 1.06, kam: [5.6, 2.5, 1.35], mata: [.05, 1.52, 0], suara: [1.25, .7, .75], klakson: 1.12 },
  ojol: { nama: 'motor matic', top: 18, gas: 3.4, rem: 8.5, lincah: 1.06, kam: [5.6, 2.5, 1.35], mata: [.05, 1.52, 0], suara: [1.22, .7, .75], klakson: 1.12 },
  hatch: { nama: 'mobil kecil', ...mobil(26, 3.6, 4.7, [7.6, 2.9, 1.2], [.1, 1.2, .36], [.62, .6, .7], .82) },
  sedan: { nama: 'sedan', ...mobil(29, 4, 5.3, [8.2, 2.8, 1.1], [.1, 1.12, .37], [.58, .62, .7], .78) },
  mpv: { nama: 'mobil keluarga', ...mobil(25, 3.1, 5.2, [8.2, 3.15, 1.3], [.45, 1.36, .37], [.6, .58, .75], .8) },
  suv: { nama: 'SUV', ...mobil(27, 3.4, 5.6, [8.8, 3.35, 1.45], [.4, 1.5, .4], [.5, .6, .85], .7) },
  taksi: { nama: 'taksi', ...mobil(25, 3.2, 5.1, [8.2, 3.15, 1.3], [.45, 1.36, .37], [.6, .58, .75], .84) },
  angkot: { nama: 'angkot', ...mobil(19, 2.4, 4.6, [7.9, 3.2, 1.4], [1.35, 1.38, .34], [.7, .75, .95], .92, 8) },
  pikap: { nama: 'pikap', ...mobil(22, 2.7, 4.9, [8.2, 3.15, 1.3], [1.15, 1.38, .35], [.56, .7, .95], .76, 8) },
  minibus: { nama: 'minibus', ...mobil(21, 2, 6.4, [10.4, 4, 1.7], [2.45, 1.75, .5], [.42, .55, 1.05], .6, 7) },
  boks: { nama: 'truk boks', ...mobil(19, 1.7, 7, [11.4, 4.6, 1.9], [2.2, 1.95, .5], [.36, .5, 1.2], .5, 6.5) },
  pasir: { nama: 'truk pasir', ...mobil(17, 1.4, 7.2, [11.2, 4.4, 1.8], [2.2, 1.95, .5], [.33, .5, 1.3], .48, 6) },
  bus: { nama: 'bus', ...mobil(20, 1.35, 9.5, [15.5, 5.6, 2.3], [4.3, 2.35, .7], [.28, .45, 1.3], .42, 6) }
};
/** Laju belok (radian per detik) menurut jenis kendaraan. */
export function belok(kind, setir, v) { const D = DRIVE[kind], a = abs(v); return D.belok ? setir * sign(v || 1) * min(a / D.belok, 5.8 / max(1, a)) : setir * min(1, a / 3.5) * (1.75 * D.lincah / (1 + (a / 9) ** 1.35)) * sign(v || 1); }

/** Naik, turun, dan menyetop kendaraan. Pengemudi yang disetop turun sendiri ke tepi jalan; tidak ada kekerasan. */
export function kendaraan({ net, jam, wall, G, H, scene, X }) {
  const sopir = [], bebas = (x, z, c) => !jam.cars.some(o => { if (o === c || o.off || abs(o.x - x) + abs(o.z - z) > 12) return false; const [a, s] = kotak(o, x, z); return a < .35 && s < .35; });
  /** Jarak titik ke sisi kotak kendaraan: [memanjang, melebar], negatif bila di dalam. */
  const kotak = (o, x, z) => { const dx = x - o.x, dz = z - o.z, fx = sin(o.yaw), fz = -cos(o.yaw); return [abs(dx * fx + dz * fz) - o.len / 2, abs(dx * -fz + dz * fx) - o.wid / 2]; }, jarak = (o, x, z) => { const [a, s] = kotak(o, x, z); return hypot(max(0, a), max(0, s)); };
  const titik = (c, maju, kanan) => { const fx = sin(c.yaw), fz = -cos(c.yaw); return [c.x + fx * maju - fz * kanan, c.z + fz * maju + fx * kanan]; };
  /** Tempat turun yang kosong: kiri, kanan, belakang, lalu depan. null bila semuanya terhalang. */
  function turun(c) { const w = c.wid / 2 + .45, l = c.len / 2 + .5, m = RODA2(c.kind) ? 0 : min(1, c.len * .15); for (const [a, s] of [[m, -w], [m, w], [-m, -w], [-m, w], [-l, 0], [l, 0]]) { const [x, z] = titik(c, a, s); if (wall.clear(c.x, c.z, x, z) < 1 || !bebas(x, z, c)) continue; const k = { x, z, dir: 0 }; wall.push(k, .3); if (hypot(k.x - x, k.z - z) > .2 || G.muka(x, z) === X.MUKA.air) continue; return [x, z]; } return null; }
  /** Yang bisa dilakukan di titik ini: { teks, c, jenis }. */
  function pilihan(P) { let best = null, d = 8; for (const c of jam.cars) { if (c.off || c.mine || c.tamu) continue; const j = jarak(c, P.x, P.z), boleh = c.kosong && c.setop?.fase !== 'rem'; if (boleh ? j < 2.6 && j - 3 < d : !c.setop && !c.kosong && j < d) { d = boleh ? j - 3 : j; best = { c, jenis: boleh ? 'naik' : 'setop' }; } } return best; }
  function setop(c) { c.setop = { fase: 'rem', t: 0 }; }
  /** Pengemudi berjalan memutari kendaraannya ke tepi kiri jalan. */
  function keluar(c) {
    const motor = RODA2(c.kind), maju = motor ? 0 : clamp(c.len / 2 - 1.6, 0, 3), w = c.wid / 2 + .45, pintu = titik(c, maju, motor ? -w : w); let tepi = titik(c, maju, -(w + .3)); if (c.e) { const o = net.point(c.e, c.dir, clamp(c.s + maju, 0, c.e.L), c.e.w / 2 + .9, {}); if (wall.clear(c.x, c.z, o.x, o.z) === 1 && hypot(o.x - c.x, o.z - c.z) < 9) tepi = [o.x, o.z]; }
    const jalan = motor ? [pintu, tepi] : [pintu, titik(c, c.len / 2 + .7, w), titik(c, c.len / 2 + .7, -w), tepi]; if (!H) return { x: tepi[0], z: tepi[1] }; if (sopir.length > 2) sopir.shift().o.dispose();
    const o = H.orang({ rupa: c.rupa || 0, helm: c.helm }); o.pakaiHelm(motor); scene.add(o.group); const s = { o, c, jalan, i: 1, x: pintu[0], z: pintu[1], dir: c.yaw, v: 0, tiba: 0, pulang: false }; sopir.push(s); return s;
  }
  const buang = s => { s.o.dispose(); sopir.splice(sopir.indexOf(s), 1); };
  return {
    kotak, jarak, turun, pilihan, setop, titik, sopir,
    /** Pindahkan kendaraan ke dekat pemain, di tempat yang kosong. */
    panggil(c, P) { for (const r of [2.2, 3, 4.5, 6, 8]) for (let i = 0; i < 12; i++) { const a = P.dir + (i % 2 ? 1 : -1) * (i >> 1) * PI / 6, x = P.x + sin(a) * r, z = P.z - cos(a) * r, m = G.muka(x, z), k = { x, z, dir: 0 }; if (wall.clear(P.x, P.z, x, z) < 1 || m === X.MUKA.air || m === X.MUKA.tangga || !bebas(x, z, c)) continue; wall.push(k, .8); if (hypot(k.x - x, k.z - z) > .05) continue; Object.assign(c, { x, z, yaw: P.dir, v: 0, tinggal: 0 }); return true; } return false; },
    step(dt, P) {
      for (const c of jam.cars) { const s = c.setop; if (!s) continue; s.t += dt; if (s.fase === 'rem' && c.v < .05 && s.t > .7) { s.fase = 'turun'; s.t = 0; c.kosong = c.diam = true; c.lean = RODA2(c.kind) ? -.13 : 0; s.orang = keluar(c); } else if (s.fase === 'turun' && !c.mine && s.t > 25 && jarak(c, P.x, P.z) > 10) { s.fase = 'pulang'; if (s.orang?.o) { s.orang.pulang = true; s.orang.jalan = [...s.orang.jalan].reverse(); s.orang.i = 1; s.orang.tiba = 0; } else lepas(c); } else if (s.fase === 'pulang' && s.t > 45) { const q = sopir.find(q => q.c === c); if (q) buang(q); lepas(c); } }
      for (const s of [...sopir]) {
        const t = s.jalan[s.i]; if (t) { const dx = t[0] - s.x, dz = t[1] - s.z, l = hypot(dx, dz); if (l < .15) s.i++; else { s.dir = sudut(s.dir + sudut(atan2(dx, -dz) - s.dir) * min(1, dt * 7)); s.v += (1.5 - s.v) * min(1, dt * 6); s.x += dx / l * min(l, s.v * dt); s.z += dz / l * min(l, s.v * dt); } }
        else { s.v = 0; s.tiba += dt; if (s.pulang) { lepas(s.c); buang(s); continue; } s.dir = sudut(s.dir + sudut(atan2(P.x - s.x, -(P.z - s.z)) - s.dir) * min(1, dt * 4)); if (s.c.mine && !s.dadah) { s.dadah = true; s.o.lambai(); } }
        s.o.group.position.set(s.x, G.y(s.x, s.z) + .02, s.z); s.o.group.rotation.y = -s.dir; s.o.step(dt, s.v, { arah: -s.dir }); if (!s.pulang && hypot(s.x - P.x, s.z - P.z) > 80) { buang(s); if (!s.c.mine && s.c.setop) lepas(s.c); }
      }
    },
    dispose() { [...sopir].forEach(buang); }
  };
  function lepas(c) { if (c.mine) return; c.setop = null; if (c.e) { c.kosong = c.diam = false; c.v = 0; c.lean = 0; } }
}
