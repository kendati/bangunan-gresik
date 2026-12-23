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
