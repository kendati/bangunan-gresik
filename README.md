# Jelajah Gresik — Virtual Tour 360 v5 (Sampling Assets)

Struktur ini sudah sinkron dengan repository GitHub `Virtual-tour-gresik` dan folder `assets` yang kamu buat:

```text
assets/
├── panoramas/   ← foto 360 equirectangular
├── images/      ← foto detail / galeri
├── videos/      ← video hotspot
├── audio/       ← audio latar
├── logo/        ← logo
└── maps/        ← denah/peta
```

## Sampling yang disertakan
- 13 panorama 360 dummy/test berformat 2:1 di `assets/panoramas/`
- 3 foto detail di `assets/images/`
- 1 video sample di `assets/videos/`
- 1 audio sample di `assets/audio/`
- logo dan denah sample di `assets/logo/` dan `assets/maps/`

## Cara penggantian
Ganti file sample dengan file asli memakai nama file yang sama agar JavaScript tidak perlu diubah. Untuk panorama asli, gunakan equirectangular 2:1.

## Sinkronisasi kode
`script.js` sekarang memakai path lokal `assets/...`, termasuk audio lokal dan sample hotspot foto/video. Struktur ini cocok dengan folder yang sudah kamu buat di GitHub.


## v6 — Peta Leaflet + Koordinat Manual + Hotspot Manual

Versi ini **tidak menggunakan database**.

### Peta
Peta menggunakan Leaflet:
- OSM (`OpenStreetMap`)
- Satelit (`Esri World Imagery`)
- marker destinasi berdasarkan latitude/longitude manual
- tombol "Lokasi saya" menggunakan geolocation browser
- klik marker -> buka scene Virtual Tour

Koordinat diatur pada `script.js`:

```js
const MANUAL_COORDINATES = {
  setigi: { lat: -6.9845, lng: 112.4900 },
  ...
};
```

**Angka demo harus diverifikasi dan diganti dengan GPS/Google Maps sebelum publikasi.**

### Hotspot manual tanpa database

Hotspot tetap ditulis langsung dalam `TOUR_DATA`:

```js
hotspots: [
  {
    type: 'scene',
    pitch: -35,
    yaw: 90,
    sceneId: 'sceneLain',
    text: 'Lanjut ke scene berikutnya'
  },
  {
    type: 'photo',
    pitch: -10,
    yaw: 45,
    image: 'assets/images/contoh.jpg',
    caption: 'Foto detail'
  }
]
```

Pannellum:
- `yaw = 90` → arah horizontal 90°
- `pitch = 0` → horizon
- `pitch = -90` → lurus ke bawah/tanah
- `pitch = 90` → lurus ke atas

Jadi untuk menempatkan hotspot ke objek yang terlihat agak di bawah garis horizon, gunakan misalnya `pitch: -20` s.d. `-45`, lalu sesuaikan `yaw` sampai tepat di objek.

### Penting tentang "real-time"
Karena tidak ada database:
- perubahan hotspot **tidak tersimpan otomatis ke server**
- perubahan disimpan setelah file `script.js` diedit dan di-commit ke GitHub
- setelah GitHub Pages selesai deploy, versi online akan memakai hotspot baru

