# Kemajuan Dunia 3D

Kerjaan menurut prompt terakhir pengguna (2026-12-29). Versi uji di cabang `claude/project-thread-1su2ts`; tahap 1 dan 2 ditayangkan lebih dulu lewat PR 12 atas permintaan pengguna ("sishkan untuk deploy sejauh apapun progresmu dan bisa dilanjut lagi nanti"). Tahap 8 (karakter Dunia Real) ada di [karakter-dunia-real.md](karakter-dunia-real.md).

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

## Titik lanjutan

Berikutnya tahap 3 (multiplayer): baca batas Realtime, hitung kuota untuk 5, 12, dan 50 pemain, lalu buat `src/world3d/online.js`. Setelah itu tahap 4, 5, 6, 7, 9, dan 10. Yang sudah disiapkan: `jam.draw(..., lain)` menggambar kendaraan pemain lain, `H.orang({ rompi })` membuat tokoh pemain lain, `H.pejalan()` membuat pejalan kaki manusia yang belum dipasang di `props.js`, dan tokoh sudah bisa melambai, joget, mengarahkan tangan, serta basah.

Kekurangan yang diketahui: lantai pendopo yang ditinggikan belum dihitung sebagai tanah, jadi kaki tokoh sedikit terbenam di sana; batang pohon belum menahan kendaraan.
