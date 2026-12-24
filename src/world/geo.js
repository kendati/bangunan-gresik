// Dunia memakai meter: x ke timur, z ke selatan, y ke atas, dengan titik nol di tengah kabupaten.
export const LAT0 = -7.17, LON0 = 112.6;
const rad = d => d * Math.PI / 180;
export const MX = 111320 * Math.cos(rad(LAT0)), MZ = 110574;
export const toXZ = (lat, lon) => [(lon - LON0) * MX, (LAT0 - lat) * MZ];
export const toLL = (x, z) => [LAT0 - z / MZ, LON0 + x / MX];

const FAR = 90;
/** Jarak kaki dinding foto ke tiap arah. `line` berisi [yaw, pitch] batas tanah dengan bangunan atau pohon; H tinggi kamera di atas tanah. */
export function groundLine(line, H, far = FAR) {
  const p = [...line].sort((a, b) => a[0] - b[0]), n = p.length;
  return yaw => {
    const y = ((yaw + 180) % 360 + 360) % 360 - 180;
    let i = p.findIndex(q => q[0] > y); if (i < 0) i = n;
    const a = p[(i + n - 1) % n], b = p[i % n], ya = i === 0 ? a[0] - 360 : a[0], yb = i === n ? b[0] + 360 : b[0];
    const t = yb === ya ? 0 : (y - ya) / (yb - ya);
    return Math.min(far, H / Math.tan(rad(Math.max(1, -(a[1] + (b[1] - a[1]) * t)))));
  };
}
/** Arah (derajat, searah jarum jam dari utara) dan jarak dari a ke b. */
export const bearing = (ax, az, bx, bz) => [Math.atan2(bx - ax, az - bz) * 180 / Math.PI, Math.hypot(bx - ax, bz - az)];
const FREE = .5, SOFT = .43;
/** Jarak di dalam foto untuk pengunjung yang sudah berjalan r meter dari kamera, bila dinding fotonya di D. Sampai setengah jalan sama persis; sesudahnya foto mendekat makin pelan dan dindingnya tidak pernah tertembus. */
export const ease = (r, D) => { const f = D * FREE, k = D * SOFT; return r <= f ? r : f + k * (r - f) / (k + r - f); };
/** Jangkauan sebuah foto, jauh melewati dindingnya. `near(arah)` jarak dinding ke arah itu. Foto digeser mengikuti pengunjung (`off`) supaya matanya selalu di dalam foto. */
export function roam(x, z, near) {
  const off = [0, 0], reach = D => Math.max(60, Math.min(D * 4, D + 400));
  return {
    off, ratio(px, pz) { const [b, r] = bearing(x, z, px, pz); return r / reach(near(b)); },
    /** Apakah titik ini benar-benar di dalam foto? Di bawah 1 berarti belum sampai dindingnya. */
    raw(px, pz) { const [b, r] = bearing(x, z, px, pz); return r / near(b); },
    follow(px, pz) { const [b, r] = bearing(x, z, px, pz), k = r ? 1 - ease(r, near(b)) / r : 0; off[0] = (px - x) * k; off[1] = (pz - z) * k; },
    /** Arah dan jarak sebuah titik dunia dari kamera foto, setelah fotonya digeser. */
    at: (px, pz) => bearing(x, z, px - off[0], pz - off[1])
  };
}
/** Bagian panorama yang terlihat dari posisi lain. `c` posisi mata terhadap kamera foto, D jarak dinding, H tinggi kamera foto. Hasilnya arah dari kamera foto dan perbesarannya. */
export function seen(c, yaw, pitch, D, H) {
  const a = rad(yaw), p = rad(pitch), v = [Math.sin(a) * Math.cos(p), Math.sin(p), -Math.cos(a) * Math.cos(p)], r = Math.hypot(c[0], c[2]), k = r > D * .9 ? D * .9 / r : 1, x = c[0] * k, z = c[2] * k;
  const A = Math.max(1e-9, v[0] ** 2 + v[2] ** 2), B = x * v[0] + z * v[2], wall = (-B + Math.sqrt(B * B - A * (x * x + z * z - D * D))) / A, floor = v[1] < 0 ? Math.max(.5, (-H - c[1]) / v[1]) : Infinity;
  const t = Math.min(wall, floor), h = [x + v[0] * t, c[1] + v[1] * t, z + v[2] * t], flat = Math.hypot(h[0], h[2]);
  return { yaw: Math.atan2(h[0], -h[2]) / rad(1), pitch: Math.atan2(h[1], flat) / rad(1), scale: Math.max(.45, Math.min(4, Math.hypot(flat, h[1]) / t)) };
}
