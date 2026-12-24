# Panduan pengelola

## Menambah bangunan

1. Menu Bangunan > Tambah bangunan. Isi nama; slug terisi sendiri.
2. Klik peta untuk menentukan koordinat, atau ketik angkanya. Centang "sudah diverifikasi" hanya bila posisinya pasti.
3. Kosongkan tahun dan informasi teknis yang belum ada sumbernya. Halaman publik akan menulis "Data belum tersedia".
4. Biarkan berstatus Draf sampai panoramanya siap, lalu ubah menjadi Terbit.

## Menambah panorama

1. Menu Panorama dan scene > Tambah scene, pilih bangunan dan sumbernya.
2. Panorama 360°: tekan Unggah panorama 360° dan pilih foto rasio 2:1. Foto drone asli boleh dipakai. Browser mengecilkannya menjadi 8192 px dan 4096 px, membuat thumbnail, serta membaca GPS dan arah dari foto DJI. Kerjakan di komputer, karena ponsel sering kekurangan memori.
3. Kuula: tempel link share atau post (utamakan link satu foto, bukan koleksi), lalu tekan Pratinjau Kuula. Link profil ditolak karena tidak bisa ditampilkan.
4. Model 3D: unggah GLB (maksimal 50 MB) atau isi URL GLTF.
5. Simpan, tekan Pratinjau, putar ke tampilan terbaik, lalu tekan Jadikan arah awal.
6. Ubah status menjadi Terbit.

## Foto lama dan garis waktu

Foto dari sisi yang sama tetapi waktu berbeda cukup menjadi satu titik.

1. Unggah foto lamanya sebagai scene biasa di bangunan yang sama.
2. Di Edit scene, isi Foto lama dari titik dengan titik foto terkininya, lalu simpan.
3. Isi Tanggal foto diambil pada kedua foto. Tanggal terisi sendiri bila masih tersimpan di berkas yang diunggah.

Pengunjung selalu melihat foto terkini lebih dulu dan membuka foto lamanya dari tombol jam di kiri atas. Foto lama tidak muncul di daftar titik, dan hotspot dari titik lain yang menuju ke sana disembunyikan. Untuk membatalkan, pilih "Bukan, ini foto terkini".

## Hotspot Studio

1. Pilih bangunan dan scene.
2. Tekan Tambah hotspot, lalu klik objek di panorama. Menggeser tetap memutar kamera.
3. Pilih jenis, isi judul dan data lain, tekan Pratinjau, lalu Simpan. Hotspot langsung tersimpan.
4. Untuk mengedit, klik penandanya atau pilih dari daftar. Tombol Pindahkan titik memilih posisi baru. Status Nonaktif menyembunyikannya dari publik.

**Tampilan.** Buka bagian Tampilan untuk mengatur ukuran, kepekatan, putaran, warna, ikon sendiri, label, dan animasi. Posisi Rebah di lantai atau Menempel di dinding membuat penanda mengikuti perspektif foto. "Tampilkan di semua foto lokasi ini" cukup dibuat sekali. "Buka otomatis" membuka kartunya saat titik dimuat.

**Cepat menyambung titik.** Seret gambar titik di bawah panorama ke dalam foto. Centang "Buat juga hotspot balik" supaya jalan pulangnya ikut dibuat; periksa letaknya sesudah itu.

**Banyak sekaligus.** Centang beberapa hotspot, lalu pakai tombol di atas daftar atau papan ketik: H tambah, C salin, V tempel (boleh di scene lain), D duplikat, E ubah sekaligus, Delete hapus, Z urungkan, G garis bantu. Urungkan berlaku selama halaman itu belum ditinggalkan.

Jenis yang tersedia: teks dan gambar tempel, informasi, pindah lokasi, foto, video, audio, dokumentasi, Kuula, panorama luar, tautan, model 3D, dan cerita pilihan. Hotspot dan kenangan bisa ditempel di panorama biasa maupun Kuula. Untuk model 3D, hotspot tampil sebagai daftar di samping. Bila arah awal foto diubah di editor Kuula, titik yang sudah ditempel ikut bergeser.

## Pengaturan tur

Berlaku untuk semua foto di satu bangunan: musik latar, layar pembuka, arah pandang yang dipertahankan saat pindah titik, putar otomatis, pindah titik otomatis, logo penutup kaki tripod, denah interaktif, dan status tidak terdaftar. Bagian Bagikan dan sematkan membuat kode untuk memasang tur di situs lain.

Tidak terdaftar bukan pengaman: siapa pun yang punya tautannya bisa membuka, dan datanya tetap bisa dibaca lewat API.

## Koreksi foto dan urutan

Di Panorama dan scene, tombol Pratinjau dan koreksi mengatur kecerahan, kontras, warna, dan kemiringan tanpa mengubah berkas asli. Luruskan foto sebelum menaruh hotspot, karena titik yang sudah ada tidak ikut bergeser. Pilih satu bangunan untuk mengubah urutan titik atau mengunggah banyak panorama sekaligus.

## Moderasi

Kenangan dan ulasan baru berstatus Menunggu dan belum terlihat publik. Setujui, tolak, atau hapus dari menu Moderasi. Tab Dilaporkan berisi kenangan yang dilaporkan pengunjung. Periksa foto kiriman, terutama wajah orang dan pelat nomor.

## Peran

| | Editor | Admin |
| --- | --- | --- |
| Bangunan, scene, hotspot, media, kategori, koordinat, moderasi | ya | ya |
| Profil DCKPKP, pengaturan situs, pengguna, audit log | tidak | ya |
