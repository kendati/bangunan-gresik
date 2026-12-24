const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const taken = s => s.settings?.taken || '';
/** Tanggal pengambilan foto ('2026-05-20') sebagai teks. Kosong bila belum diisi. */
export const takenText = s => { const [y, m, d] = taken(s).split('-').map(Number); return y ? [d, MONTHS[m - 1], y].filter(Boolean).join(' ') : ''; };
/** Nama sebuah foto di garis waktu: tanggalnya, atau keterangannya bila tanggalnya belum diisi. */
export const eraName = s => takenText(s) || (s.now ? s.title : 'Terkini');
/** Foto lama disisipkan ke titik foto terkininya (`settings.past_of`), jadi satu sisi tetap satu titik. Pasangan yang hilang, di bangunan lain, atau menunjuk ke foto lama lain diabaikan supaya fotonya tidak lenyap dari situs. */
export function timeline(scenes) {
  const byId = new Map(scenes.map(s => [s.id, s]));
  const nowOf = s => { const n = byId.get(s.settings?.past_of); return n && n !== s && n.building_id === s.building_id && !byId.has(n.settings?.past_of) ? n : null; };
  const past = scenes.filter(nowOf), current = scenes.filter(s => !past.includes(s));
  past.forEach(s => { s.now = nowOf(s); });
  // Dari yang paling lama. Foto tanpa tanggal dianggap lebih lama daripada yang bertanggal; foto terkini selalu terakhir.
  current.forEach(s => { s.times = [...past.filter(p => p.now === s).sort((a, b) => taken(a).localeCompare(taken(b)) || a.sort_order - b.sort_order), s]; });
  past.forEach(s => { s.times = s.now.times; });
  return { current, past };
}
