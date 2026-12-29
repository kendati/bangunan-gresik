// Aturan main bersama: nama, penyaring kata, pemeriksaan kiriman, dan penghalusan gerak. Tanpa DOM dan tanpa jaringan, supaya bisa diuji sendiri.
const { hypot, min, max, floor, PI, abs } = Math, wrap = a => ((a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;

/** Paket Supabase Free: 100 pesan per detik untuk seluruh situs. Satu siaran di ruang berisi N orang dihitung N pesan, jadi laju x N x N. */
export const RUANG = { muat: 6, anggaran: 40, laju: 3, detak: 4.5, hilang: 10 };
/** Kiriman gerak per detik untuk satu pemain di ruang berisi n orang, supaya satu ruang tidak melewati anggaran. */
export const lajuKirim = n => n < 2 ? 0 : min(RUANG.laju, RUANG.anggaran / (n * n));

export const JENIS = ['kaki', 'sport', 'matic', 'ojol', 'hatch', 'sedan', 'mpv', 'suv', 'taksi', 'angkot', 'pikap', 'minibus', 'boks', 'pasir', 'bus'];
export const WARNA = ['#f7c21a', '#d7263d', '#2a7fd4', '#2f9e5b', '#e8622c', '#8c4bc0', '#18a5a5', '#e06a9b'];
export const ALAT = ['air', 'kembang', 'balon', 'gelembung', 'konfeti', 'senter', 'bendera', 'lambai', 'joget', 'klakson'];
/** Status pemain dalam satu angka. */
export const STATUS = { joget: 1, senter: 2, bendera: 4, tenaga: 8, rem: 16 };

// ---------------------------------------------------------------- nama
const DEPAN = ['Bandeng', 'Pudak', 'Damar', 'Krawu', 'Jubung', 'Rusa', 'Songkok', 'Sarung', 'Otak-Otak', 'Kupat', 'Martabak', 'Kolak', 'Perahu', 'Camar', 'Giri', 'Tambak'], BELAKANG = ['Gesit', 'Ceria', 'Santai', 'Kilat', 'Lincah', 'Jenaka', 'Asyik', 'Manis', 'Tangguh', 'Riang'];
export const namaAcak = (r = Math.random) => { for (;;) { const n = `${DEPAN[floor(r() * DEPAN.length)]} ${BELAKANG[floor(r() * BELAKANG.length)]} ${10 + floor(r() * 90)}`; if (n.length <= 16) return n; } };
const KASAR = ['anjing', 'anjir', 'anjg', 'asu', 'bajingan', 'bangsat', 'bangke', 'babi', 'monyet', 'goblok', 'goblog', 'tolol', 'idiot', 'kontol', 'memek', 'ngentot', 'ngentod', 'entot', 'jancok', 'jancuk', 'dancok', 'cuk', 'cok', 'jembut', 'perek', 'lonte', 'pelacur', 'pepek', 'puki', 'pukimak', 'setan', 'kampret', 'kimak', 'tempik', 'matamu', 'ndasmu', 'gathel', 'gatel', 'bokep', 'porno', 'telek', 'tai', 'taik', 'keparat', 'fuck', 'fucking', 'shit', 'bitch', 'asshole', 'dick', 'pussy', 'nigger', 'nigga', 'cunt', 'whore', 'slut', 'porn', 'sex', 'seks', 'rape', 'nazi', 'hitler'];
/** Kata yang cukup panjang untuk dicari juga di tengah tulisan yang disambung. Kata pendek hanya dicocokkan utuh supaya "kasur" atau "cokelat" tidak kena. */
const SAMBUNG = KASAR.filter(k => k.length > 5);
const RESMI = ['admin', 'administrator', 'moderator', 'operator', 'pengelola', 'petugas', 'resmi', 'official', 'bupati', 'wabup', 'gubernur', 'presiden', 'camat', 'lurah', 'kades', 'walikota', 'sekda', 'dinas', 'pemkab', 'pemda', 'pemprov', 'pemerintah', 'dckpkp', 'jesika', 'jesica', 'polisi', 'polres', 'polsek', 'satpol', 'dishub', 'kodim', 'koramil', 'kpk', 'dprd', 'dpr', 'supabase', 'anthropic', 'claude', 'sistem', 'system'];
/** Samakan ejaan: huruf kecil, tanpa aksen, angka pengganti huruf dibaca hurufnya, huruf berulang dirapatkan. */
const eja = s => String(s).normalize('NFKD').replace(/[\u0300-\u036f\u200b-\u200f\u2060\ufeff]/g, '').toLowerCase().replace(/[04]/g, c => c === '0' ? 'o' : 'a').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[5$]/g, 's').replace(/7/g, 't').replace(/@/g, 'a').replace(/8/g, 'b').replace(/9/g, 'g'), rapat = s => s.replace(/(.)\1+/g, '$1');
const memuat = (s, utuh, sambung) => { const e = eja(s), kata = e.split(/[^a-z]+/).filter(Boolean).flatMap(k => [k, rapat(k)]), satu = e.split(/[^a-z]+/).filter(Boolean), huruf = satu.length > 2 && satu.every(k => k.length < 2) ? satu.join('') : '', semua = rapat(e.replace(/[^a-z]/g, '')); return utuh.some(k => kata.includes(k) || huruf === k) || sambung.some(k => semua.includes(rapat(k))); };
export const kasar = s => memuat(s, KASAR, SAMBUNG);
/** Periksa nama. Hasil: { nama } atau { salah }. */
export function periksaNama(s) {
  const n = String(s ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim(); if (n.length < 3) return { salah: 'Nama minimal 3 karakter.' }; if (n.length > 16) return { salah: 'Nama maksimal 16 karakter.' };
  if (!/^[\p{Script=Latin}\d .'_-]+$/u.test(n) || !/\p{L}/u.test(n)) return { salah: 'Pakai huruf, angka, spasi, titik, atau tanda hubung.' }; if (kasar(n)) return { salah: 'Pilih nama lain yang lebih sopan.' }; if (memuat(n, RESMI, RESMI.filter(k => k.length > 4))) return { salah: 'Nama itu mirip nama resmi. Pilih yang lain.' }; if (nomor(n)) return { salah: 'Jangan memakai nomor telepon.' }; return { nama: n };
}

// ---------------------------------------------------------------- pesan
const nomor = s => (String(s).replace(/[oO]/g, '0').match(/\+?\d[\d\s().-]{6,}\d/g) || []).some(m => m.replace(/\D/g, '').length >= 8);
export const PESAN = { panjang: 120, simpan: 20, balon: 8, jeda: 2, cepat: ['Halo!', 'Ikut saya', 'Tunggu', 'Keren', 'Terima kasih', 'Dadah'] };
/** Periksa pesan teks. Hasil: { teks } atau { salah }. */
export function periksaPesan(s) {
  const t = String(s ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/([^\s\d])\1{5,}/gu, '$1$1$1').replace(/\s+/g, ' ').trim(); if (!t) return { salah: '' }; if (t.length > PESAN.panjang) return { salah: `Pesan maksimal ${PESAN.panjang} karakter.` };
  if (kasar(t)) return { salah: 'Pesan tidak dikirim karena memuat kata kasar.' }; if (nomor(t)) return { salah: 'Pesan tidak dikirim karena memuat nomor telepon.' }; return { teks: t };
}

// ---------------------------------------------------------------- pembatas laju
/** Ember: paling banyak `isi` kejadian sekaligus, lalu satu tiap `jeda` detik. */
export function ember(isi, jeda) { let n = isi, t0 = null; return t => { if (t0 !== null) n = min(isi, n + (t - t0) / jeda); t0 = t; if (n < 1 - 1e-6) return false; n -= 1; return true; }; }

// ---------------------------------------------------------------- pemeriksaan kiriman
const angka = (v, a, b) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b, bulat = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
export const ukuran = d => { try { return JSON.stringify(d).length; } catch { return Infinity; } };
export const ID = /^[a-z0-9]{12}$/;
/** Kiriman gerak: [urut, x, y, z, arah, laju, jenis, warna kendaraan, status, setir]. r: jari-jari peta. */
export function periksaGerak(d, r) {
  if (!Array.isArray(d) || d.length !== 10 || ukuran(d) > 160) return null; const [n, x, y, z, a, v, k, w, s, b] = d;
  if (!bulat(n, 0, 1e9) || !angka(x, -r - 60, r + 60) || !angka(z, -r - 60, r + 60) || !angka(y, -60, 260) || !angka(a, -3.2, 3.2) || !angka(v, -6, 40) || !bulat(k, 0, JENIS.length - 1) || !bulat(w, 0, 0xffffff) || !bulat(s, 0, 31) || !angka(b, -1, 1)) return null;
  return { n, x, y, z, a, v, jenis: JENIS[k], w, s, b };
}
/** Kejadian alat: [jenis, x, y, z, arah, dongak, angka acak]. */
export function periksaAlat(d, r) { if (!Array.isArray(d) || d.length !== 7 || ukuran(d) > 120) return null; const [k, x, y, z, a, p, b] = d; return bulat(k, 0, ALAT.length - 1) && angka(x, -r - 60, r + 60) && angka(y, -60, 260) && angka(z, -r - 60, r + 60) && angka(a, -3.2, 3.2) && angka(p, -1.6, 1.6) && bulat(b, 0, 65535) ? { alat: ALAT[k], x, y, z, a, p, b } : null; }
/** Batas satu kiriman suara (huruf base64). Paket Free membatasi 256 KB per siaran. */
export const SUARA = { detik: 8, jeda: 10, besar: 180000 };
export function periksaSuara(d) { return d && typeof d === 'object' && typeof d.d === 'string' && d.d.length > 200 && d.d.length <= SUARA.besar && /^[A-Za-z0-9+/]+={0,2}$/.test(d.d) && /^audio\/(webm|mp4|ogg)(;codecs=[a-z0-9.]+)?$/.test(d.m) && angka(d.l, .2, SUARA.detik + 1) ? { d: d.d, m: d.m, l: d.l } : null; }

/** Penjaga satu pengirim: menolak spam, urutan mundur, dan perpindahan mustahil. */
export function penjaga(r) {
  const e = { gerak: ember(8, .2), teks: ember(2, PESAN.jeda), alat: ember(6, .3), suara: ember(1, SUARA.jeda - 1), nama: ember(3, 5) }; let last = null, ditolak = null, buruk = 0;
  return {
    boleh: (k, t) => e[k](t) || (buruk++, false), get buruk() { return buruk; },
    gerak(d, t) {
      if (!e.gerak(t)) { buruk++; return null; } const g = periksaGerak(d, r); if (!g) { buruk++; return null; } if (last && g.n <= last.n && last.n - g.n < 1e6) return null;
      if (last) { const l = hypot(g.x - last.x, g.z - last.z), boleh = 46 * (t - last.t) + 14; if (l > boleh) { ditolak ??= t; if (t - ditolak < 3) { buruk++; return null; } g.lompat = true; } } ditolak = null; last = { n: g.n, x: g.x, z: g.z, t }; return g;
    }
  };
}

// ---------------------------------------------------------------- penghalusan
/** Memutar ulang gerak pemain lain sedikit terlambat, di antara dua kiriman yang sudah tiba. */
export function halus() {
  const L = []; let jeda = .5;
  return {
    get jeda() { return jeda; }, get kosong() { return !L.length; },
    tambah(t, g) { const p = L.at(-1); if (p && !g.lompat && t - p.t < 2) jeda += (min(1.3, max(.35, (t - p.t) * 1.25)) - jeda) * .3; if (g.lompat || (p && t - p.t > 6)) L.length = 0; L.push({ t, ...g }); if (L.length > 12) L.shift(); },
    baca(sekarang) {
      if (!L.length) return null; const t = sekarang - jeda; while (L.length > 2 && L[1].t <= t) L.shift(); const a = L[0], b = L[1]; if (t <= a.t) return { ...a };
      if (!b || t >= b.t) { const q = b && t >= b.t ? b : a, dt = min(.8, t - q.t), redup = dt * (1 - dt / 2.4); return { ...q, x: q.x + Math.sin(q.a) * q.v * redup, z: q.z - Math.cos(q.a) * q.v * redup, v: t - q.t > 1.4 ? 0 : q.v }; }
      const h = b.t - a.t, u = (t - a.t) / h, u2 = u * u, u3 = u2 * u, l = hypot(b.x - a.x, b.z - a.z), rem = v => { const m = abs(v) * h; return m > l * 2 + .5 ? v * (l * 2 + .5) / m : v; }, va = rem(a.v), vb = rem(b.v);
      const k = (p, m, q, n) => (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * h * m + (3 * u2 - 2 * u3) * q + (u3 - u2) * h * n; return { ...(u < .5 ? a : b), x: k(a.x, Math.sin(a.a) * va, b.x, Math.sin(b.a) * vb), z: k(a.z, -Math.cos(a.a) * va, b.z, -Math.cos(b.a) * vb), y: a.y + (b.y - a.y) * u, a: wrap(a.a + wrap(b.a - a.a) * u), v: a.v + (b.v - a.v) * u, b: a.b + (b.b - a.b) * u };
    }
  };
}
