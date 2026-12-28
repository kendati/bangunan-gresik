"""Siapkan langit HDRI Dunia 3D dari foto HDR berlisensi CC0 (Poly Haven, lewat paket npm @pmndrs/assets, hdri/venice.exr).
Pakai: python tools/bake_langit3d.py venice.exr assets/dunia3d/tekstur/langit.webp
Hanya belahan atas yang dipakai. Gedung di cakrawala dibuang dengan menarik langit di atasnya ke bawah, lalu nilai terangnya disimpan sebagai akar(c / 3)."""
import sys, numpy as np, OpenEXR
from PIL import Image
ch = OpenEXR.File(sys.argv[1]).channels(); a = (ch['RGB'].pixels if 'RGB' in ch else ch['RGBA'].pixels[..., :3] if 'RGBA' in ch else np.dstack([ch[k].pixels for k in 'RGB'])).astype(float)
H, W = a.shape[:2]; lum = a.mean(2); up = H // 2
# tinggi cakrawala tiap kolom: gedung lebih gelap daripada langit di atasnya
hz = np.zeros(W)
for x in range(W):
    sky = np.median(lum[up - 45:up - 25, x]); col = lum[up - 26:up, x] < sky * .62; hz[x] = (26 - np.argmax(col)) if col.any() else 1
hz = np.array([hz[np.arange(x - 9, x + 10) % W].max() for x in range(W)]); k = np.hanning(25); k /= k.sum(); hz = np.convolve(np.r_[hz[-12:], hz, hz[:12]], k, 'valid') + 2.5
OW, OH = 1024, 256; out = np.zeros((OH, OW, 3)); Y = (np.arange(OH) + .5) / OH  # 0 zenit, 1 cakrawala
for i in range(OW):
    x = i / OW * W; x0 = int(x) % W; f = x - int(x); h = hz[x0] * (1 - f) + hz[(x0 + 1) % W] * f; y = Y * (up - h); y0 = np.clip(y.astype(int), 0, H - 2); g = (y - y0)[:, None]
    c = lambda xx: a[y0, xx] * (1 - g) + a[y0 + 1, xx] * g
    out[:, i] = c(x0) * (1 - f) + c((x0 + 1) % W) * f
l = out.mean(2); p = l[150:240].sum(0); q = np.convolve(np.r_[p[-40:], p, p[:40]], np.ones(81) / 81, 'valid'); print('cahaya terkuat di kolom', q.argmax() / OW, 'terang', np.median(l), l.max())
out *= .42 / np.median(l); Image.fromarray((np.sqrt(np.clip(out / 3, 0, 1)) * 255 + .5).astype('uint8')).save(sys.argv[2], quality=95, method=6)
