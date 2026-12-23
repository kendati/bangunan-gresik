# JESIKA (Jelajah Gresik Asyik)

Situs panorama 360° dan model 3D bangunan di Kabupaten Gresik. Pengunjung bisa berpindah lokasi, membuka informasi di titik tertentu, meninggalkan kenangan, dan memberi ulasan. Pengelola mengatur semuanya lewat dashboard di `/admin/`.

Situs ini berupa HTML, CSS, dan modul JavaScript tanpa proses build, jadi bisa langsung dilayani GitHub Pages. Data, login, dan unggahan memakai Supabase.

## Menjalankan di komputer

Butuh Node.js 22 atau lebih baru.

```bash
npm install
npm start                          # http://localhost:5173, memakai Supabase di src/config.js
node tools/serve.mjs --lokal       # http://localhost:5174, database tiruan di memori untuk latihan
npm test                           # uji aturan akses database dan validasi link Kuula
```

Mode `--lokal` menjalankan migrasi yang sama di dalam memori. Data hilang saat server dimatikan, jadi aman untuk mencoba dashboard. Akun latihannya `admin@lokal.test`, `editor@lokal.test`, dan `warga@lokal.test`; kata sandinya ada di `tools/serve.mjs`.

## Dokumentasi

- [Memasang Supabase dan menerbitkan situs](docs/PEMASANGAN.md)
- [Panduan pengelola](docs/PANDUAN-ADMIN.md)
- [Status fitur dan keputusan teknis](docs/STATUS.md)

## Susunan folder

| Folder | Isi |
| --- | --- |
| `src/pages`, `src/components` | Halaman dan komponen publik |
| `src/viewer` | Penampil Pannellum, Kuula, dan model 3D dengan antarmuka yang sama |
| `src/world` | Dunia yang bisa dijalani: ruang foto 360°, bangunan dan jalan dari peta, tokoh |
| `src/admin` | Dashboard dan Hotspot Studio |
| `src/services` | Akses Supabase dan validasi Kuula |
| `supabase` | Migrasi database dan data awal |
| `assets/panoramas` | Panorama dalam versi HD, ringan, dan thumbnail |
| `assets/data/seed.json` | Salinan statis yang dipakai bila database tidak terjangkau |
| `assets/dunia` | Bangunan dan jalan asli per petak (Overture Maps dan OpenStreetMap, ODbL), serta garis tanah foto (`foto.json`) |
| `assets/logo` | Logo JESIKA (`jesika.png`, `jesika.webp`) dan ikon persegi (`ikon.png`) |
| `tools` | Server lokal, penggabung foto drone, pembuat data awal, pembuat data dunia |
| `vendor` | Pannellum, Leaflet, supabase-js, model-viewer, Three.js, Font Awesome |

## Sumber data

- Panorama: dokumentasi drone DJI milik pengelola. Koordinat dan arah kamera diambil dari metadata foto.
- Profil dinas: https://dckpkp.gresikkab.go.id, dengan tautan sumber di halamannya.
- Peta: OpenStreetMap dan Esri World Imagery.
- Bangunan dan jalan di dunia: Overture Maps 2026-12-16.0, memuat data OpenStreetMap (ODbL).
