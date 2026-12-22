# Status fitur dan keputusan teknis

Diperiksa 23 Desember 2026. "Emulator" berarti `node tools/serve.mjs --lokal`: database tiruan dengan aturan akses yang sama.

## Sudah diuji

| Bagian | Diuji di |
| --- | --- |
| Beranda, halaman bangunan, peta dan pencariannya, halaman DCKPKP | Supabase asli |
| Panorama ringan lalu HD, pindah scene lewat hotspot, peta mini dan kerucut arah | Supabase asli |
| Kiriman kenangan berfoto dan ulasan tertahan, kiriman ganda ditolak, tamu tidak bisa menyetujui | Supabase asli |
| Kenangan muncul kembali di titik yang sama setelah disetujui | Emulator |
| Hotspot Studio: tambah, edit, pindah, nonaktif, hapus | Emulator |
| Bangunan, koordinat di peta, unggah panorama 12000 px dengan GPS, model GLB, Media Library, pengaturan, pengguna, audit log | Emulator |
| Embed Kuula dan Player API, memakai satu panorama publik milik orang lain | Emulator |
| Pembatasan peran editor dan akun tanpa peran | Emulator dan `npm test` |
| Salinan statis saat database tidak terjangkau | Browser, dengan koneksi Supabase diblokir |
| Lebar 375 px tanpa geser ke samping, publik dan dashboard | Emulator |

## Butuh pengaturan dari pemilik

- Akun admin pertama, alamat redirect, dan login Google. Lihat [PEMASANGAN.md](PEMASANGAN.md).
- Tur Kuula milik sendiri. Profil `kl16748` tidak punya post publik saat diperiksa, jadi belum ada scene Kuula di data awal.

## Belum bisa diuji

- Login, email pemulihan kata sandi, dan unggahan dashboard pada Supabase asli, karena akun admin belum ada.
- Layar penuh, sensor gerak ponsel, dan lokasi saya. Ketiganya butuh browser atau perangkat sungguhan.
- Penayangan di GitHub Pages.

## Keputusan teknis

- **Panorama besar.** Versi 4096 px tampil dulu, lalu diganti 8192 px bila perangkat sanggup. Ukurannya 1 sampai 4 MB per foto, jadi ubin multires belum diperlukan. Pertimbangkan `generate.py` dari Pannellum bila nanti memakai foto di atas 8192 px.
- **Model kawasan.** GLB cocok untuk satu bangunan. Untuk hasil fotogrametri sekawasan, tambahkan penyedia baru di `src/viewer/index.js` yang memakai CesiumJS dan 3D Tiles; antarmuka penampilnya sudah sama.
- **Anti-spam.** Kiriman dibatasi per pengunjung dan per alamat IP yang di-hash, ditambah kolom jebakan bot. Bila spam tetap lolos, tambahkan Cloudflare Turnstile lewat Edge Function.
- **Foto yang tidak dipakai.** Panorama di luar Gresik (Watu Jengger, outbound, KPSPAM) dan dua foto dengan sambungan rusak tidak dimasukkan.
- **Penamaan lokasi.** Folder "ISLAMIC" ternyata Gresik Universal Science menurut papan namanya, dan foto 029_0011 adalah Situs Giri Kedaton menurut OpenStreetMap.
