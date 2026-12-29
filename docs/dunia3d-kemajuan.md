# Kemajuan Dunia 3D

Kerjaan menurut prompt terakhir pengguna (2026-12-29). Versi uji di cabang `claude/project-thread-1su2ts`; belum digabung ke main. Tahap 8 (karakter Dunia Real) ada di [karakter-dunia-real.md](karakter-dunia-real.md).

## Tahap 1. Kondisi asli

- `tools/banding_dunia3d.cjs` membuat gambar berdampingan foto 360 dan Dunia 3D dari posisi, tinggi, dan arah yang sama (`api.sudut` di `src/pages/world3d.js`). Dipakai di kelima titik Alun-Alun Menganti, masing-masing empat arah.
- `tools/bake_muka3d.py` meluruskan muka 25 bangunan di sekeliling alun-alun dari foto itu. Orang, kendaraan, dan plat nomor ditutup dengan tambalan. Letaknya dari silang arah dua foto (galat 1 sampai 2 m).
- Bangunan "Toko Usaha Baru 1" di data peta berdiri di tengah alun-alun; di foto tidak ada, jadi dihapus.
- Tinggi kamera foto `sisi-timur` tercatat 3,7 m, tetapi kaki tiang dan pohon di foto cocok dengan sekitar 1,6 m di atas tanah setempat.
- Papan nama toko hanya memakai nama dari data atau yang terlihat di foto. Toko tanpa nama tidak diberi papan.
- Masih berbeda: cahaya (foto siang, dunia sore), bentuk tiap pohon, orang dan pedagang, kabel yang ruwet, serta bangunan di luar jangkauan foto tanah.
