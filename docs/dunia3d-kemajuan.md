# Kemajuan Dunia 3D

Kerjaan menurut prompt terakhir pengguna (2026-12-29). Versi uji di cabang `claude/project-thread-1su2ts`; ditayangkan bertahap (tahap 1 dan 2 lewat PR 12) atas permintaan pengguna ("sishkan untuk deploy sejauh apapun progresmu dan bisa dilanjut lagi nanti"). Tahap 8 (karakter Dunia Real) ada di [karakter-dunia-real.md](karakter-dunia-real.md).

## Tahap 1. Kondisi asli

- `tools/banding_dunia3d.cjs` membuat gambar berdampingan foto 360 dan Dunia 3D dari posisi, tinggi, dan arah yang sama (`api.sudut` di `src/pages/world3d.js`). Dipakai di kelima titik Alun-Alun Menganti, masing-masing empat arah.
- `tools/bake_muka3d.py` meluruskan muka 25 bangunan di sekeliling alun-alun dari foto itu. Orang, kendaraan, dan plat nomor ditutup dengan tambalan. Letaknya dari silang arah dua foto (galat 1 sampai 2 m).
- Bangunan "Toko Usaha Baru 1" di data peta berdiri di tengah alun-alun; di foto tidak ada, jadi dihapus.
- Tinggi kamera foto `sisi-timur` tercatat 3,7 m, tetapi kaki tiang dan pohon di foto cocok dengan sekitar 1,6 m di atas tanah setempat.
- Papan nama toko hanya memakai nama dari data atau yang terlihat di foto. Toko tanpa nama tidak diberi papan.
- Masih berbeda: cahaya (foto siang, dunia sore), bentuk tiap pohon, orang dan pedagang, kabel yang ruwet, serta bangunan di luar jangkauan foto tanah.

Ketinggian tanah: Copernicus GLO-30 (30 m, dihaluskan), data bebas pakai dengan pencantuman sumber; sumbernya tertulis di pojok layar Dunia 3D.

## Tahap 2. Turun, naik, dan setop kendaraan

- `src/world3d/drive.js`: `DRIVE` (laju, tenaga, rem, jari-jari putar, kamera, suara tiap jenis) dan `kendaraan()` (setop, pengemudi turun ke tepi, mencari sisi turun yang kosong, memanggil motor). `hop()` di `src/pages/world3d.js` menjadi satu tombol Turun, Naik, atau Setop.
- `src/world3d/traffic.js`: jenis baru pikap dan minibus, kendaraan parkir (`parkir()`), dan kendaraan yang ditinggal dilewati dari samping. Yang ditinggal dihapus setelah 90 detik dan lebih dari 120 m.
- `src/world3d/human.js`: pemain dan pengendara memakai model manusia dari tahap 8. Lalu lintas memakai bentuk yang dibekukan dalam sikap duduk, dengan delapan warna baju.
- Diuji di Chromium: 13 jenis disetop, dinaiki, dipacu 5 detik, direm, dan ditinggal; motor ditolak di tangga dan air; 12 lokasi berjalan tanpa galat; ukuran layar iPhone 13 dan Pixel 7. HP asli belum diuji.
- Sopir di dalam mobil tidak terlihat karena kacanya gelap; ia baru tampak saat turun.

## Tahap 3. Main bersama tanpa login

- `src/world3d/online.js` (jaringan), `src/world3d/bersama.js` (tampilan), `src/world3d/aturan.js` (aturan dan pemeriksaan, tanpa ketergantungan). Presence memuat nama dan warna, Broadcast memuat gerak, pesan, dan alat. Tidak ada tabel, Storage, atau putar ulang.
- Paket Supabase proyek ini **Free**: 100 pesan per detik dan 200 koneksi untuk seluruh proyek, 2 juta pesan per bulan. Tiap kiriman dihitung 1 + jumlah penerima, jadi laju x N x N:

| Pemain seruang | 3 kiriman per detik | Yang dipakai |
|---|---|---|
| 5 | 75 pesan per detik | 1,6 kiriman per detik, 40 pesan per detik |
| 6 | 108 (melewati batas) | 1,1 kiriman per detik, 40 pesan per detik |
| 12 | 432 (melewati batas) | tidak dipakai, ruang berisi 6 |
| 50 | 7.500 (melewati batas paket Pro juga) | tidak dipakai |

- Keputusan: 6 pemain per ruang, anggaran 40 pesan per detik per ruang, laju `min(3, 40/N²)`. Dua ruang penuh sekaligus masih di bawah batas.
- Hitungan sebenarnya (`tools/hitung_pesan.cjs`, 5 menit, 6 pemain terus bergerak, server tiruan): 1.898 kiriman, 11.388 pesan, rata-rata 38 per detik, puncak 54, rata-rata 115 byte. Kuota sebulan cukup untuk sekitar 14 jam ruang penuh, atau sekitar 46 jam bila hanya berdua.
- Hanya satu tab sendirian tidak mengirim gerak sama sekali.
- Server Realtime asli diuji 2026-12-29 di situs langsung lewat Chrome: dua tab di ruang teman saling terlihat, gerak dan pesan sampai. Putus sambungan dan ruang penuh baru diuji dengan server tiruan.

## Tahap 4 dan 5. Percakapan dan alat

- Pesan hanya di layar (balon 8 detik, 20 baris terakhir). Pesan suara mati secara bawaan; menyalakannya di versi uji dengan menambah `?suara=1` pada alamat, misalnya `#/dunia3d/alun-alun-menganti?suara=1`.
- Sepuluh alat di `src/world3d/alat.js`. Yang dikirim hanya jenis, posisi, arah, dan angka acak.

## Tahap 6. Malam hujan

- Pilihan "Suasana" di Pengaturan, tersimpan di `dunia3d-waktu`; `?waktu=malam` untuk uji. `src/world3d/malam.js` memuat hujan, percikan, dan daftar lampu; cahayanya dihitung sekali di efek kamera (`lampuMalam` di `src/world3d/gfx.js`), jadi semua bahan ikut terang tanpa dibuat ulang. Paling banyak 20 lampu terdekat (10 di HP).
- Batas: cahaya lampu tidak terhalang dinding, dan bidang yang disorot dari dekat tampak sedikit bersegi.

## Tahap 7. Detail

- Goresan, debu, stiker, plat kusam, jas hujan pengendara, pejalan kaki manusia (`H.pejalan()`), gorden dan lampu jendela berbeda tiap petak dinding, daun lebih halus, kendaraan 64 menjadi 82 (34 di HP).
- Batas: model manusianya laki-laki semua, jadi pejalan kaki perempuan belum ada.

## Tahap 9. Keamanan dan sakelar pengelola

- Penerima menolak posisi mustahil, jenis tidak dikenal, kiriman besar, dan spam. Nama dan pesan ditulis sebagai teks biasa. Pengenal acak tiap kali halaman dibuka.
- `assets/pengelola.json`: ubah `multiplayer`, `teks`, `suara`, atau `alat` menjadi `false` untuk mematikannya bagi semua orang. Halaman yang sedang terbuka ikut dalam sekitar 1 menit setelah berkasnya tayang. `suara` bernilai `"uji"` berarti hanya dengan `?suara=1`.
- Batas: salurannya umum, jadi orang yang paham teknis bisa meniru pengenal pemain lain di ruang yang sama.

### Langkah Supabase yang perlu disetujui (belum dijalankan)

1. Saluran privat: matikan "Allow public access" di Realtime Settings, buat kebijakan RLS pada `realtime.messages` yang hanya mengizinkan topik berawalan `d3:` untuk `broadcast` dan `presence`, lalu tambah `private: true` di `online.js`. Kebijakan ini membatasi nama topik. Peniruan pengenal baru benar-benar tertutup bila tiap pemain memakai login anonim.
2. Batas laju di server: disetujui pengguna 2026-12-31, tetapi **tidak bisa dipasang di paket Free**. Di Realtime Settings, "Max events per second" hanya bisa diubah mulai paket Pro. Tidak ada pengaturan yang diubah; yang berlaku batas bawaan 100 pesan per detik.
3. Sakelar di dashboard admin: butuh satu baris pengaturan baru di database, menggantikan `assets/pengelola.json`.

## Tahap 10. Pengujian

- `npm test`; `node tools/uji_bersama.cjs [folder gambar]` (dua browser: saling terlihat, ganti nama, nama tetap, pesan, alat, putus, kiriman palsu, ruang penuh, suara); `node tools/hitung_pesan.cjs 5 6`. Dua yang terakhir perlu server lokal di port 5173.
- 13 jenis kendaraan disetop, dinaiki, dan ditinggal. Tangga Giri Kedaton: pejalan kaki naik di 51 dari 52 titik, motor ditolak di 52 dari 52. Kebun bisa dimasuki keduanya. 12 destinasi berjalan tanpa galat.
- Belum diuji: HP asli, Safari iPhone, dan 30 gambar per detik di HP menengah.
- Laptop Intel Iris Xe (Alun-Alun Menganti): mutu Rendah 960x448 sekitar 52 gambar per detik saat sore dan 38 saat malam hujan; mutu Sedang 1280x598 sekitar 25. Mutu otomatis menurunkan beban sendiri bila tersendat. Target 60 di mutu Sedang belum tercapai.

## Titik lanjutan

Kekurangan yang diketahui: lantai pendopo yang ditinggikan belum dihitung sebagai tanah, jadi kaki tokoh sedikit terbenam di sana; batang pohon belum menahan kendaraan; pejalan kaki perempuan belum ada. Sebelas destinasi lain belum dicocokkan dengan foto 360 seperti Alun-Alun Menganti.
