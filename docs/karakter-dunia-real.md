# Karakter manusia Dunia Real (tahap 8)

Status 2026-12-29: selesai di versi uji, belum digabung dan belum tayang.

| Permintaan | Status | Keterangan |
|---|---|---|
| Tubuh orang dewasa Indonesia, tangan berjari | selesai | Tinggi sekitar 1,7 m, jari mengepal saat lari dan menggenggam pistol. Tangan memakai sarung tangan kerja. |
| Wajah, mata berkedip, alis, rambut, pori | selesai | Berkedip, melirik, tersenyum saat melambai. Pori hanya digambar dari dekat. Rambut tertutup helm. |
| Tekstur kain, jahitan, lipatan | selesai | Pakaian: seragam kerja dongker, rompi DCKPKP, sepatu kerja. |
| Bernapas, jalan, lari, berhenti, belok, melambai | selesai | Napas, jalan, menoleh, dan melambai dari rekaman gerak; lari dihitung. Tombol H atau ikon tangan. |
| Kaki tidak meluncur atau tenggelam | sebagian | Pada laju jalan (1,9 m/dtk) dan lari (5 dan 9 m/dtk) geseran telapak saat menapak, nilai tengahnya di bawah 0,06 m/dtk. Pada laju peralihan sekitar 3 m/dtk masih 0,16 m/dtk. |
| Cahaya, bayangan, warna mengikuti foto | selesai | Arah matahari ditebak dari bagian langit paling terang; di foto mendung bayangannya tipis. |
| Versi ringan | selesai | `petugas-ringan.glb`, 2.995 segitiga, tekstur 512, kerangka sama. Dipakai otomatis di HP. |
| Uji HP asli | belum diuji | Hanya ukuran layar HP di Chromium. |

Pilihan yang diambil: laju jalan diturunkan dari 3,2 ke 1,9 m/dtk karena 3,2 m/dtk sudah laju orang berlari kecil, sehingga kaki pasti meluncur. Laju lari tetap 9 m/dtk.

## Sumber dan izin
- Model `Construction_Male_08` dan gerak `idle_breathe`, `idle_look_around`, `walk`, `wave` dari [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), lisensi MIT, hak cipta 2020 Microsoft. Salinan lisensinya di `assets/dunia/orang/LICENSE-ROCKETBOX.md`. Bentuk glTF diambil dari rilis [ch-bas/rocketbox-threejs](https://github.com/ch-bas/rocketbox-threejs) v0.1.1.
- Tokoh umum dari pustaka itu, bukan tiruan orang tertentu. Merek di radio dihapus dari tekstur.

## Membuat ulang
1. `python3 tools/bake_seragam.py <font.ttf> <folder tekstur asli> <folder hasil> [512]`
2. `node tools/bake_orang.mjs Construction_Male_08.mid.glb assets/dunia/orang/petugas.glb --wajah=EyeBlinkLeft,EyeBlinkRight,EyeLookInLeft,EyeLookInRight,EyeLookOutLeft,EyeLookOutRight,BrowInnerUp,MouthSmileLeft,MouthSmileRight --tekstur=<folder hasil>`
3. Versi ringan: perintah yang sama dengan `--segitiga=3000`, tanpa `--wajah`, dan tekstur 512.
4. `node tools/bake_orang.mjs rocketbox-anims-male.glb assets/dunia/orang/gerak.glb --gerak=idle_breathe,walk,idle_look_around,wave`
