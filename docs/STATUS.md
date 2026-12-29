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
| Panorama Kuula: zoom, kenangan dan hotspot menempel di titiknya, tautan arah pandang | Emulator |
| Pembatasan peran editor dan akun tanpa peran | Emulator dan `npm test` |
| Salinan statis saat database tidak terjangkau | Browser, dengan koneksi Supabase diblokir |
| Lebar 375 px tanpa geser ke samping, publik dan dashboard | Emulator |

## Dunia 3D (`#/dunia3d/<lokasi>`)

Pilihan pertama (atas permintaan pengguna) di samping Dunia Real: naik motor sore hari di jalan sekitar tiap destinasi, bergaya gim (nyelip, bar tenaga, jalan basah). Dunia Real tidak berubah dan tidak memakai bangunan buatan.

- **Asli.** Letak dan bentuk denah jalan, bangunan, air, taman, nama jalan, dan nama usaha dalam radius 620 m diambil dari Overture Maps rilis 2026-12-16.0 (OpenStreetMap, Google, Microsoft; lisensi ODbL, atribusi tampil di layar). Tekstur aspal, paving, tanah, dan rumput dipotong dari foto 360 di `assets/panoramas`.
- **Dibentuk dari foto.** Bangunan khas 12 destinasi ada di `src/world3d/landmarks.js`, ukurannya dikira dari foto udara dan foto 360.
- **Perkiraan.** Muka rumah, jumlah lantai yang tidak tercatat, pohon, papan iklan, tiang, dan lalu lintas. Pendopo, GNI, Pudak Galeri, dan Gelora baru memakai data peta; fotonya di Kuula belum dibandingkan.
- **Data.** `assets/dunia3d/<slug>.json` dibuat oleh `tools/bake_dunia3d.py` (bagian `UBAH` memuat koreksi per lokasi). Lokasi baru: jalankan alat itu, tambah slug di `src/world3d/list.js`, buat gambar kecil di `assets/dunia3d/pratinjau`, dan bila perlu tambah bangunannya di `landmarks.js`.
- **Kondisi asli.** Lokasi dengan `asli: 1` di `UBAH` (sekarang semua 12 lokasi) memuat juga jalan setapak, tangga, jalan tanah, pagar, sawah, kebun, semak, dan ketinggian tanah. Tidak ada kanstin, trotoar, atau marka kecuali ditulis di `UBAH` dari foto (`ubin`, `tanah`, `lebar`, `geser`, `ganti`; `marka`, `kanstin`, `trotoar`, `median` berisi kelas jalan yang memilikinya; `per` permukaan satu ruas jalan; `lahan`, `kolam`, `kaki` jiplakan foto udara). `src/world3d/ground.js` adalah satu-satunya sumber tinggi (`h`, `y`), jenis permukaan (`muka`), dan aturan gerak (`BOLEH`): motor ditolak di tangga dan air. Lapisan datar dipotong mengikuti petak ketinggian (`drape`) supaya tidak berkedip. Ketinggian dari Copernicus DEM GLO-30 (petak 30 m, dihaluskan), jadi undakan kecil tidak tampak. Overture tidak membawa tag `incline`, `ramp`, `handrail`, dan `step_count`; tanda itu dipakai bila datanya ada. Alat pembuat data menulis `catatan-<slug>.json` berisi jalan yang buktinya kurang.
- **Mesin.** `vendor/three3d.min.js` adalah three.js 0.188.0 yang hanya memuat bagian yang dipakai. `gfx.js` langit, pantulan, dan warna akhir; `city.js` jalan dan rumah; `traffic.js` lalu lintas; `model.js` kendaraan dan orang; `props.js` tiang, warung, asap.
- **Pindah dunia.** Bilah atas kedua dunia memuat sakelar 3D dan Real untuk destinasi yang sama (`worldSwitch` di `src/world3d/list.js`).
- **Mutu.** Rendah, Sedang, Tinggi. Bawaannya otomatis: kartu grafis terpadu dan HP mulai dari Sedang. Bila tidak mencapai 60 FPS, yang diturunkan berurutan adalah pantulan, motion blur, bayangan, ketajaman gambar, lalu tingkat mutunya. Untuk pemeriksaan: `?mutu=0..2`, `?tahap=0..4` (efek grafis dinyalakan bertahap), `?beku=1`, `?di=x,z,derajat`.
- **Grafis, 4 tahap.** (1) Permukaan: foto aspal, paving, tanah, dan tembok dari foto 360 sendiri, dengan normal map, noda basah, dan AO; pola tidak berulang karena dua petak digeser acak (`acak` di `gfx.js`). (2) Cahaya: langit HDRI "venice" dari Poly Haven (CC0, lewat paket `@pmndrs/assets`, diolah `tools/bake_langit3d.py`) diputar agar matahari cocok dengan bayangan, bayangan melembut menurut jarak, daun tembus cahaya. (3) Jalan basah: pantulan, asap, uap, cipratan, bloom khusus lampu. (4) Rasa film: motion blur dengan pemain tetap tajam, warna sejuk di gelap dan hangat di terang.
- **Pantulan.** Memakai cermin datar (dunia digambar sekali lagi dari bawah jalan), bukan screen space reflection, supaya benda di luar layar ikut memantul dan tidak ada tepi yang hilang.
- **Main bersama, alat, dan malam hujan.** Pemain di destinasi yang sama saling terlihat lewat Supabase Realtime tanpa menyimpan apa pun; sakelar pengelola ada di `assets/pengelola.json`. Aturan, kuota, dan langkah lanjutannya di [dunia3d-kemajuan.md](dunia3d-kemajuan.md).
- **Merek.** Nama usaha bermerek diganti nama umum oleh `umum()` di `tools/bake_dunia3d.py`; tidak ada logo merek asli.

## Dunia yang bisa dijalani (`#/dunia`)

Di peta, kartu tiap lokasi memuat dua pilihan, "Dunia 3D" (pertama, atas permintaan pengguna) dan "Dunia Real" (foto 360), serta daftar foto lokasi itu yang bisa dimasuki; lokasi tanpa foto seperti itu tidak menampilkannya.

- **Ruang foto.** Foto 360° setinggi pejalan dijadikan lantai dan dinding di koordinat aslinya. `assets/dunia/foto.json` berisi garis batas tanah dan bangunan tiap foto dalam `[yaw, pitch]`, dikunci dengan `panorama_url`. Foto baru tanpa garis langsung bisa dimasuki: foto rendah dijalani dalam lingkaran datar, foto di atas 12 m diterbangi. Menambah garisnya di sini memperluas area jalan.
- **Pintu masuk.** Tidak ada menu Dunia. Pengunjung masuk dari tombol "Jalan di dunia Gresik" di halaman Peta yang membuka pilihan Dunia 3D atau Dunia Real, atau dari kartu lokasi di peta. `#/dunia` lama dialihkan ke daftar itu, `#/dunia/<lokasi>/<titik>` langsung masuk, dan `#/dunia/lanjut` kembali ke posisi terakhir.
- **Jangkauan.** Dinding foto tetap di tempat aslinya; didorong lebih jauh, orang dan benda di foto jadi rebah di tanah. Mendorong ke tepi foto sekitar 0,7 detik melanjutkan ke area jalan berikutnya yang searah. Foto udara bisa dijelajahi sampai 2 kali tinggi kameranya.
- **Terbang.** Foto udara menjadi area terbang; naik atau turun melewati batasnya menyambung ke foto lain di bangunan yang sama. Foto di daftar `HOVER` (`src/world/spots.js`) hanya bisa dijelajahi sambil melayang.
- **Jangkauan.** Pengunjung bisa berjalan atau terbang sampai 4 kali jarak dinding foto, minimal 60 m (`roam` di `geo.js`). Setelah setengah jalan foto ikut bergeser dan mendekat makin pelan, jadi dindingnya tidak pernah tertembus. Dari luar fotonya tidak ada gambar baru; itu butuh foto tambahan.
- **Alat.** Pistol kembang api dan pistol air ada di `src/world/tools.js`; suaranya dibuat di browser.
- **Jet tempur.** `src/world/jet.js` (bentuk bergaya Rafale, kursi lontar, parasut; cahaya dan pantulannya diambil dari foto yang sedang diterbangi, sedangkan foto Kuula memakai langit bawaan) dan `src/world/strike.js` (rudal, ledakan, balon sasaran). Jet hanya terbang di foto udara setinggi 30 m atau lebih. Rudal selalu meledak di udara, jadi bangunan dan orang di foto tidak pernah tampak rusak; pertahankan ini. Guncangan dikurangi bila perangkat meminta gerak minimal.
- **Benda di dekat kamera** (orang, motor) tampak rebah di lantai, karena satu foto tidak menyimpan kedalaman. Foto tambahan setiap 5 sampai 10 m mengurangi hal ini.
- **Hanya foto asli.** Pengunjung tidak bisa keluar dari area foto; tidak ada bangunan atau tanah buatan. Pindah area lewat label, tepi foto, atau peta.
- **Panorama Kuula** ikut dijelajahi (`src/world/kuula.js`). Gambarnya tetap di iframe Kuula di belakang kanvas; arah dan zoomnya dihitung dari posisi pengunjung (`seen` di `geo.js`), jadi yang didekati membesar. Tinggi kamera dan jarak dinding hanya perkiraan. Mengunggah foto aslinya lewat dashboard memberi ruang yang lebih akurat.
- **Tokoh Dunia Real** (`src/world/avatar.js`): manusia bertulang dari Microsoft Rocketbox (MIT). Sumber, izin, status, dan cara membuat ulang ada di `docs/karakter-dunia-real.md`. Cahaya dan bayangannya dari foto 360 yang sedang dimasuki. HP memakai versi ringan. Bila model gagal diunduh, tokoh sederhana yang lama dipakai.
- **three.min.js** dibuat dari three 0.188.0 dengan esbuild, hanya memuat kelas yang dipakai di `src/world` dan `src/pages/world.js`.

## Garis waktu foto

- **Data.** `scenes.settings.past_of` berisi id foto terkininya dan `settings.taken` tanggalnya (`2026-05-20`). `src/lib/timeline.js` memisahkan keduanya saat katalog dimuat: `b.scenes` hanya berisi foto terkini, `b.past` foto lama, dan `s.times` semua foto satu titik dari yang paling lama. Pasangan yang tidak sah diabaikan supaya foto tidak hilang dari situs.
- **Dunia.** Jet, terbang, dan berjalan hanya berpindah ke foto terkini (`live` di `src/pages/world.js`). Foto lama dibuka lewat tombol jam di panel foto.
- **Tanggal.** Berkas WebP di `assets/panoramas` sudah tidak menyimpan tanggal. Tanpa `taken`, garis waktu memakai judul foto lama dan "Terkini".

## Fitur studio setara Kuula

- **Data.** Tampilan hotspot di `hotspots.style`, koreksi foto di `scenes.settings`, pengaturan tur di `buildings.tour` (semuanya JSON, kosong berarti bawaan). Migrasi `20261223000005` harus dijalankan sebelum kode ini tayang.
- **Lantai dan dinding.** `src/viewer/flat.js` menaruh penanda di ruang CSS 3D dengan kamera yang sama, jadi berlaku untuk Pannellum dan Kuula. Benda di lapisan ini selalu di atas penanda biasa.
- **Kunjungan.** Hanya jumlah per foto per hari; tidak ada data pengunjung.
- **Tidak dibuat.** Mode VR, tur berkata sandi, terbit ke Google Street View, video dari tur, deskripsi AI, dan riwayat revisi permanen. Koreksi kemiringan tidak berlaku untuk panorama Kuula.

## Butuh pengaturan dari pemilik

- Alamat redirect untuk tautan lupa kata sandi. Lihat [PEMASANGAN.md](PEMASANGAN.md).

## Belum bisa diuji

- Login, email pemulihan kata sandi, dan unggahan dashboard pada Supabase asli, karena akun admin belum ada.
- Layar penuh, sensor gerak ponsel, dan lokasi saya. Ketiganya butuh browser atau perangkat sungguhan.
- Penayangan di GitHub Pages.

## Keputusan teknis

- **Versi terbaru.** GitHub Pages menyimpan berkas di browser 10 menit. `sw.js` membuat halaman, JS, CSS, dan JSON selalu diperiksa ke server; foto tetap memakai simpanan browser.
- **Panorama besar.** Versi 4096 px tampil dulu, lalu diganti 8192 px bila perangkat sanggup. Ukurannya 1 sampai 4 MB per foto, jadi ubin multires belum diperlukan. Pertimbangkan `generate.py` dari Pannellum bila nanti memakai foto di atas 8192 px.
- **Model kawasan.** GLB cocok untuk satu bangunan. Untuk hasil fotogrametri sekawasan, tambahkan penyedia baru di `src/viewer/index.js` yang memakai CesiumJS dan 3D Tiles; antarmuka penampilnya sudah sama.
- **Anti-spam.** Kiriman dibatasi per pengunjung dan per alamat IP yang di-hash, ditambah kolom jebakan bot. Bila spam tetap lolos, tambahkan Cloudflare Turnstile lewat Edge Function.
- **Foto yang tidak dipakai.** Panorama di luar Gresik (Watu Jengger, outbound, KPSPAM) dan dua foto dengan sambungan rusak tidak dimasukkan.
- **Penamaan lokasi.** Folder "ISLAMIC" ternyata Gresik Universal Science menurut papan namanya, dan foto 029_0011 adalah Situs Giri Kedaton menurut OpenStreetMap.
