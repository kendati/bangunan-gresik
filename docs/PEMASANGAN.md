# Memasang Supabase dan menerbitkan situs

Proyek Supabase `jelajah-gresik` (Singapura) sudah dibuat dan terisi. Untuk memakainya, cukup kerjakan bagian 1 dan 3.

## 1. Membuat admin pertama

1. Di SQL Editor, daftarkan email yang boleh menjadi admin (huruf kecil semua):

   ```sql
   insert into private.admin_invites values ('email-anda@contoh.com');
   ```

2. Buka Authentication > Users > Add user > Create new user. Isi email yang sama dan kata sandi, lalu centang Auto Confirm User. Akun itu langsung menjadi admin. Undangan berlaku sekali.
3. Buka `/admin/` di situs dan masuk.

Akun baru selalu berperan `user` tanpa akses. Peran hanya bisa diubah admin lewat menu Pengguna, dan database menolak pencabutan admin terakhir. Bila hanya pengelola yang boleh punya akun, matikan pendaftaran di Authentication > Sign In / Providers > Allow new users to sign up.

## 2. Memasang di proyek Supabase lain

1. Jalankan semua berkas di `supabase/migrations` sesuai urutan namanya, lalu `supabase/seed.sql`, di SQL Editor.
2. Salin `.env.example` menjadi `.env`, isi URL dan publishable key, lalu jalankan `npm run config`. Perintah ini menulis `src/config.js` dan menolak secret key.

Publishable key memang terlihat di browser. Data dijaga oleh aturan RLS di database. Jangan pernah memasukkan `service_role` atau secret key ke repository.

## 3. Menerbitkan ke GitHub Pages

1. Push ke branch `main`.
2. Di GitHub: Settings > Pages > Deploy from a branch, pilih `main` dan `/ (root)`.
3. Di Supabase: Authentication > URL Configuration. Isi Site URL dengan alamat situs, dan tambahkan `https://kendati.github.io/bangunan-gresik/admin/` ke Redirect URLs. Tanpa langkah ini, tautan lupa kata sandi dan login Google tidak kembali ke dashboard.

Ukuran aset sekitar 90 MB, di bawah batas 1 GB GitHub Pages. Kuota bandwidth Pages adalah 100 GB per bulan.

## 4. Login Google lewat KENDATI

Dashboard memakai sesi Google portal KENDATI, jadi tidak perlu OAuth Client sendiri. Edge Function `masuk-kendati` (kode di `supabase/functions/`) memeriksa sesi itu ke KENDATI, lalu hanya meloloskan email berperan admin atau editor dan email di `private.admin_invites`. Pasang dengan verifikasi JWT dimatikan, karena fungsi ini memeriksa tokennya sendiri. Portal mengembalikan pengguna ke `/admin/` lewat `assets/kendati-auth.js`.

## Hal yang perlu diketahui tentang paket gratis

Proyek Supabase gratis dijeda setelah sekitar satu minggu tanpa aktivitas. Saat dijeda, panorama tetap tampil dari `seed.json`, tetapi kenangan, ulasan, dan dashboard tidak berfungsi sampai proyek diaktifkan lagi. Isi `seed.json` juga tidak ikut berubah ketika konten diedit di dashboard. Penyimpanan gratis 1 GB; satu panorama memakai sekitar 2 sampai 5 MB.
