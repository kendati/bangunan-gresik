import { RUANG, ID, ukuran, penjaga, periksaNama, periksaPesan, periksaAlat, periksaSuara, ember, lajuKirim, SUARA } from './aturan.js';
const HURUF = 'abcdefghijklmnopqrstuvwxyz0123456789', acak = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => HURUF[b % 36]).join('');
export const kodeRuang = () => acak(8);
/** Sakelar pengelola: ubah assets/pengelola.json di repositori untuk mematikan fitur bagi semua orang. Gagal dibaca berarti semuanya mati. */
export async function sakelar() { try { const r = await fetch(new URL('../../assets/pengelola.json', import.meta.url), { cache: 'no-store' }); if (!r.ok) throw 0; const d = await r.json(); return { multiplayer: d.multiplayer === true, teks: d.teks === true, suara: d.suara === true || d.suara === 'uji' ? d.suara : false, alat: d.alat === true }; } catch { return { multiplayer: false, teks: false, suara: false, alat: false }; } }

/**
 * Ruang bermain lewat Supabase Realtime. Presence memuat daftar pemain (nama, warna, waktu masuk), Broadcast memuat gerak, pesan, dan alat.
 * Tidak ada yang disimpan: tanpa tabel, tanpa Storage, tanpa putar ulang. Pengenal pemain acak tiap kali halaman dibuka dan tidak terhubung ke pengunjung.
 */
export function online({ db, slug, kode = '', r, nama, warna, on = {}, jam = () => performance.now() / 1000 }) {
  const id = acak(12), orang = new Map(), hitung = { kirim: 0, terima: 0, tolak: 0, mulai: jam() }; let ch = null, no = 1, sah = false, tutup = false, status = 'menyambung', mundur = 0, tunggu = 0, masukT = Date.now(), gantiNama = ember(3, 9), pribadi = kode;
  const ubah = s => { if (s === status) return; status = s; on.status?.(s, no); }, topik = () => `d3:${slug}:${pribadi ? 'teman-' + pribadi : no}`;
  const hapus = i => { const o = orang.get(i); if (!o) return; orang.delete(i); if (o.ada) on.keluar?.(i); };
  function lepas() { const c = ch; ch = null; sah = false; [...orang.keys()].forEach(hapus); if (c) db.removeChannel(c).catch(() => {}); }
  function pindah() { lepas(); if (pribadi) { pribadi = ''; no = 1; on.kabar?.('Ruang teman sudah penuh. Anda masuk ke ruang umum.'); } else no++; masukT = Date.now(); sambung(); }
  const ulang = c => { if (tutup || c !== ch) return; lepas(); ubah('putus'); clearTimeout(tunggu); tunggu = setTimeout(sambung, [2, 4, 8, 15, 30][Math.min(4, mundur++)] * 1000); };
  /** Daftar pemain dari Presence, diurutkan menurut waktu masuk; hanya sebanyak daya tampung yang dipakai. */
  function daftar(c) { const s = c.presenceState(); return Object.keys(s).slice(0, 200).filter(k => ID.test(k)).map(k => { const m = s[k][s[k].length - 1] || {}; return { i: k, n: periksaNama(m.n).nama || 'Pemain', w: Number.isInteger(m.w) && m.w >= 0 && m.w < 8 ? m.w : 0, t: Number.isFinite(m.t) ? m.t : 9e15 }; }).sort((a, b) => a.t - b.t || (a.i < b.i ? -1 : 1)); }
  function sinkron(c) {
    if (c !== ch) return; const L = daftar(c), aku = L.findIndex(p => p.i === id);
    if (!sah) { if (L.filter(p => p.i !== id).length >= RUANG.muat) return pindah(); sah = true; mundur = 0; c.track({ n: nama, w: warna, t: masukT }); ubah('tersambung'); } else if (aku >= RUANG.muat) return pindah();
    const di = new Set(); for (const p of L.slice(0, RUANG.muat)) { if (p.i === id) continue; di.add(p.i); const o = orang.get(p.i); if (!o) { orang.set(p.i, { ...p, jaga: penjaga(r), dengar: jam(), ada: false }); on.baru?.(p.i); } else if (o.n !== p.n || o.w !== p.w) { if (!o.jaga.boleh('nama', jam())) continue; const lama = o.n; Object.assign(o, { n: p.n, w: p.w }); if (o.ada) on.nama?.(p.i, o, lama); } }
    [...orang.keys()].forEach(i => { if (!di.has(i)) hapus(i); }); on.jumlah?.(orang.size + 1);
  }
  /** Semua kiriman dianggap tidak tepercaya sampai lolos pemeriksaan. */
  function terima(jenis, m) {
    hitung.terima++; const p = m?.payload, o = p && typeof p.i === 'string' ? orang.get(p.i) : null, t = jam(); if (!o || (jenis !== 'v' && ukuran(p) > 700)) { hitung.tolak++; return; }
    if (jenis === 'g') { const g = o.jaga.gerak(p.d, t); if (!g) { hitung.tolak++; return; } o.dengar = t; if (!o.ada) { o.ada = true; on.masuk?.(p.i, o); } on.gerak?.(p.i, g, t); return; }
    const k = { c: 'teks', e: 'alat', v: 'suara' }[jenis], isi = o.ada && (jenis === 'c' ? periksaPesan(p.d).teks : jenis === 'e' ? periksaAlat(p.d, r) : periksaSuara(p.d)); if (!isi || !o.jaga.boleh(k, t)) { hitung.tolak++; return; } o.dengar = t; on[k]?.(p.i, isi, o);
  }
  function sambung() {
    if (tutup) return; if (!sah) ubah(status === 'putus' ? 'putus' : 'menyambung'); const c = ch = db.channel(topik(), { config: { broadcast: { self: false, ack: false }, presence: { key: id } } });
    c.on('presence', { event: 'sync' }, () => sinkron(c)); for (const j of ['g', 'c', 'e', 'v']) c.on('broadcast', { event: j }, m => { if (c === ch) terima(j, m); });
    c.subscribe(s => { if (c !== ch || tutup) return; if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') ulang(c); });
  }
  const kirim = (event, d) => { if (!ch || !sah || !orang.size) return false; hitung.kirim++; ch.send({ type: 'broadcast', event, payload: { i: id, d } }); return true; };
  let urut = 0, akhir = null, akhirT = -99, banyak = 0, lagi = []; const putus = () => { const c = ch; if (c) ulang(c); }; addEventListener('offline', putus); sambung();
  return {
    id, orang, hitung, get status() { return status; }, get ruang() { return pribadi ? 'teman' : no; }, get kode() { return pribadi; }, get jumlah() { return orang.size + 1; }, laju: () => lajuKirim(orang.size + 1),
    /** Kirim gerak bila berubah dan ada pemain lain; saat diam cukup tanda hidup. s: { x, y, z, a, v, k, w, s, b }. */
    gerak(s) {
      const n = orang.size + 1, t = jam(); if (n < 2 || !sah) { banyak = n; return; } let baru = n > banyak; banyak = n; if (baru) lagi = [t + .7, t + 2]; else if (lagi[0] <= t) { lagi.shift(); baru = true; } const dt = t - akhirT; // pemain baru dikirimi tiga kali, karena kiriman pertama bisa tiba sebelum ia mengenal kita
      if (!baru && dt < 1 / lajuKirim(n)) return;
      if (!baru && akhir && dt < RUANG.detak) { const x = akhir.x + Math.sin(akhir.a) * akhir.v * Math.min(.8, dt), z = akhir.z - Math.cos(akhir.a) * akhir.v * Math.min(.8, dt), da = Math.abs(Math.atan2(Math.sin(s.a - akhir.a), Math.cos(s.a - akhir.a))); if (Math.hypot(s.x - x, s.z - z) < .25 && da < .05 && s.k === akhir.k && s.s === akhir.s && s.w === akhir.w && Math.abs(s.v - akhir.v) < .4) return; }
      const b = (v, k) => Math.round(v * k) / k; if (kirim('g', [++urut, b(s.x, 100), b(s.y, 100), b(s.z, 100), b(s.a, 1000), b(s.v, 100), s.k, s.w, s.s, b(s.b, 100)])) { akhir = { ...s }; akhirT = t; }
    },
    teks: t => kirim('c', t), alat: d => kirim('e', d), suara: d => d.d.length <= SUARA.besar && kirim('v', d),
    ganti(n) { if (!gantiNama(jam())) return false; nama = n; if (sah) ch?.track({ n, w: warna, t: masukT }); return true; },
    /** Yang tidak terdengar 10 detik dianggap pergi, walau servernya belum tahu. */
    step() { const t = jam(); orang.forEach((o, i) => { if (o.ada && t - o.dengar > RUANG.hilang) { o.ada = false; on.keluar?.(i); } }); },
    tutup() { tutup = true; clearTimeout(tunggu); removeEventListener('offline', putus); lepas(); }
  };
}
