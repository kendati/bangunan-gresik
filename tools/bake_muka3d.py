"""Muka bangunan Dunia 3D dari foto 360 di repositori, diluruskan menjadi bidang tegak.
Pakai: python tools/bake_muka3d.py [slug]   Hasil: assets/dunia3d/muka/<slug>.webp dan <slug>.json
Butuh: numpy opencv-python-headless.
Panel: (foto, [arah kiri, atas kiri, kaki kiri, arah kanan, atas kanan, kaki kanan] dalam derajat kompas dan derajat dari cakrawala,
 titik kiri, titik kanan (meter, x timur, z selatan), tinggi, dalam, atap, warna dinding samping, warna atap, tambalan).
Letak titik dihitung dari silang arah dua foto, jadi galatnya sekitar 1 sampai 2 m.
Tambalan (kiri, atas, kanan, bawah dalam pecahan, cara) menutup orang, kendaraan, plat nomor, dan batang pohon:
 'g' ruang toko gelap, 't' tarik baris di atasnya ke bawah, ('s', geser) salin dari bagian lain, ('u', kiri, kanan) ulang sepotong muka toko."""
import sys, os, json, math
import numpy as np, cv2
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PX = 52
A, T, Z = 'area-tengah', 'trotoar', 'sisi-timur'
N = lambda x: (x, round(-14.7 - .149 * (x + 28.9), 2))  # garis depan toko sisi utara
S = lambda x: (x, round(20.9 - .02 * (x - 8.4), 2))      # garis depan toko sisi selatan
PANEL = {'alun-alun-menganti': [
    (T, [-75, 3.5, -4.2, -61, 4, -5.6], N(-73), N(-56), 4.2, 9, 'seng', '#8f8a80', '#8d9394', [(0, .66, .12, 1, ('s', .13))]),
    (T, [-53.5, 5, -7.6, -33, 5, -8.2], N(-56), N(-39.6), 4.6, 10, 'seng', '#a49a7a', '#a7a9a6', []),
    (T, [-33, 6.5, -8.4, -18.8, 6.5, -9], N(-39.6), N(-34.9), 4.8, 10, 'seng', '#8a4a40', '#a7a9a6', []),
    (T, [-18.8, 17, -9.2, 5.5, 16.5, -9], N(-34.9), N(-27.1), 8.4, 9, 'genteng', '#c25a38', '#a4553a', [(.42, .7, 1, 1, 'g')]),
    (T, [5.5, 6, -8.8, 17.5, 6, -7.5], N(-27.1), N(-22.8), 4.6, 8, 'seng', '#5a4a42', '#6d6a66', [(0, .72, .1, 1, ('s', .12))]),
    (A, [-42.2, .5, -8.6, -34.5, .5, -8.6], N(-17.3), N(-13.3), 3.5, 8, 'seng', '#9fb8a4', '#8f8b84', [(0, .62, .17, 1, 't')]),
    (A, [-34.5, .5, -8.7, -8.3, .5, -9.2], N(-13.3), N(-3.8), 3.4, 9, 'seng', '#6a665c', '#8f8b84', [(.17, .66, .31, 1, 'g'), (.34, .2, .5, 1, 'g'), (.55, .6, .63, .95, 'g'), (.59, .14, .93, 1, 'g')]),
    (A, [-3, 2.6, -9.3, 10.8, 2.2, -8.6], N(-3.8), N(3.3), 4, 9, 'seng', '#8f9a90', '#b5b2ab', [(0, .5, .1, 1, ('s', .1)), (.36, .7, .49, .97, 't')]),
    (A, [10.8, 7, -8.4, 22.2, 7, -7.6], N(3.3), N(7.6), 5.8, 9, 'seng', '#b9b2a6', '#9a958c', []),
    (Z, [-39, 9.5, -3.4, -26.6, 9.8, -3.4], N(7.6), N(12.6), 6, 11, 'pelana', '#d8d4ca', '#9b968c', [(0, .7, 1, 1, 'g')]),
    (Z, [-26.6, 17, -3.2, -8.6, 16.5, -3], N(12.6), N(20.2), 8.6, 10, 'genteng', '#cfcac0', '#8a5a48', [(.3, .84, .92, 1, 'g')]),
    (Z, [35, 2.3, -4.5, 57, 2.6, -5], (41.2, -21.3), (42.4, -10.6), 3.3, 9, 'seng', '#d9d8d4', '#d5d6d4', [(0, 0, .53, 1, ('u', .345, .385))]),
    (Z, [57, 3.8, -4.8, 75.5, 4.2, -6], (42.4, -10.6), (44.4, -4.8), 4, 9, 'seng', '#4f7a4c', '#a9aaa6', [(.17, 0, .43, .45, ('s', .27)), (.17, .4, .66, 1, 'g')]),
    (Z, [75.5, 12, -6.5, 95, 12, -6.5], (44.4, -4.8), (45.6, 2.2), 6.6, 9, 'datar', '#dcdad4', '#a19c93', [(0, .7, 1, 1, 'g')]),
    (Z, [95, 4, -6.4, 113.5, 3.5, -6.4], (45.6, 2.2), (47, 9.3), 3.9, 7, 'genteng', '#7d8f94', '#6f625a', [(0, .6, .3, 1, ('s', .3))]),
    (Z, [113.5, 4, -5, 126.5, 3.8, -4], (47, 9.3), (49.4, 14.6), 3.9, 7, 'seng', '#5f8f96', '#8d8f8e', [(.04, .42, 1, 1, 'g')]),
    (Z, [122.8, 15.5, -4, 133.2, 14.5, -3.2], (49.7, 14.8), (48.3, 21.2), 9.4, 9, 'genteng', '#b4b0a8', '#a04a34', [(0, .78, 1, 1, 'g')]),
    (Z, [160, 5.2, -1.2, 184, 5.2, -1.2], S(31), S(21.4), 4.2, 8, 'seng', '#9aa09c', '#b9bab6', [(0, .5, 1, 1, 'g')]),
    (Z, [187, 6, -1.3, 198, 6.5, -1.3], S(21), S(16.8), 4.4, 9, 'seng', '#a08c78', '#a65a42', []),
    (Z, [198, 14, -1.4, 215, 13, -1.2], S(16.6), S(8.6), 7.6, 9, 'genteng', '#c4705c', '#9c4e38', [(0, .66, .48, 1, 'g'), (.58, .5, .75, 1, 'g')]),
    (A, [160.5, -1, -8.7, 179, -1, -10], S(6.4), S(-.7), 3.4, 9, 'seng', '#cfc9bb', '#b2b0a8', []),
    (A, [198, 1, -9.4, 207.5, 0, -9], S(-7.4), S(-11.7), 4, 8, 'seng', '#b9c0c2', '#a9abab', [(.1, .28, .85, .56, ('u', .64, .76)), (.04, .5, .96, 1, 't')]),
    (A, [207.5, .5, -9, 222.5, -1, -8.4], S(-11.7), S(-19.8), 3.8, 10, 'seng', '#b4b6b8', '#b8b7b1', []),
    (A, [222.5, 1, -8.4, 234, .8, -7.2], S(-19.8), S(-28.8), 4.2, 14, 'datar', '#c3beb2', '#a19c93', [(0, .5, .28, 1, 'g'), (.27, .5, .53, 1, ('u', .58, .76))]),
    (A, [234, 1, -7.2, 245, .6, -5.6], S(-28.8), S(-44), 4.2, 12, 'seng', '#8e9296', '#a4a7a6', []),
]}
TINGGI, JARAK = 2048, 6

def bidang(slug, q, c, w, h):
    im = cv2.imread(f'{ROOT}/{q["panorama_url"]}'); H, W = im.shape[:2]; y0, t0, f0, y1, t1, f1 = c; m = math.radians((y0 + y1) / 2)
    g = lambda y, p: (math.tan(math.radians(y) - m), math.tan(math.radians(p)) / math.cos(math.radians(y) - m))
    M = cv2.getPerspectiveTransform(np.float32([[0, 0], [w, 0], [w, h], [0, h]]), np.float32([g(y0, t0), g(y1, t1), g(y1, f1), g(y0, f0)]))
    X, Y = np.meshgrid(np.arange(w) + .5, np.arange(h) + .5); P = np.stack([X, Y, np.ones_like(X)], -1) @ M.T; a = np.arctan(P[..., 0] / P[..., 2]); lat = np.arctan(P[..., 1] / P[..., 2] * np.cos(a)); lon = np.degrees(a + m) - q['heading']
    return cv2.remap(im, ((((lon / 360 + .5) % 1) * W)).astype(np.float32), ((.5 - lat / np.pi) * H).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)

def tambal(im, l):
    h, w = im.shape[:2]; asal = im.copy(); out = im.astype(np.float32)
    for x0, y0, x1, y1, cara in l:
        a, b, c, d = int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h); K = np.zeros((h, w), np.float32); K[b:d, a:c] = 1; n = c - a
        if cara == 'g':  # ruang dalam toko yang gelap, sedikit lebih terang di lantai
            t = np.linspace(0, 1, d - b)[:, None, None]; rusuk = np.abs((np.arange(n) / PX * 5.5) % 1 - .5)[None, :, None]; isi = np.array([24, 28, 32], np.float32) * (.75 + rusuk * 1.1) * (1 + t * .35)
        elif cara == 't': isi = np.repeat(out[max(0, b - 6):b, a:c].mean(0, keepdims=True), d - b, 0)
        elif cara[0] == 's': s = int(cara[1] * w); isi = asal[b:d, np.clip(np.arange(a, c) + s, 0, w - 1)].astype(np.float32)
        else: u, v = int(cara[1] * w), int(cara[2] * w); L = v - u; k = np.arange(n) % (2 * L); isi = asal[b:d, u + np.where(k < L, k, 2 * L - 1 - k)].astype(np.float32)
        full = out.copy(); full[b:d, a:c] = isi; K = cv2.GaussianBlur(K, (0, 0), 3)[..., None] if cara != 't' else cv2.GaussianBlur(K, (0, 0), 2)[..., None]; out = out * (1 - K) + full * K
    return out

def main(slug):
    s = json.load(open(ROOT + '/assets/data/seed.json')); b = next(q for q in s['buildings'] if q['slug'] == slug); foto = {q['slug']: q for q in s['scenes'] if q['building_id'] == b['id']}
    atlas = np.zeros((TINGGI, TINGGI, 3), np.uint8); x = y = baris = 0; J = []; L = []
    for i, (f, c, p0, p1, H, dlm, atap, dinding, warna, tb) in enumerate(PANEL[slug]):
        w, h = int(math.dist(p0, p1) * PX), int(H * PX); im = bidang(slug, foto[f], c, w, h)
        # terang disamakan antar foto supaya panel yang di bawah bayangan tidak jadi hitam
        g = np.median(im.mean(2)); k = np.clip((92 / max(20, g)) ** .55, .8, 1.7); im = np.clip(255 * (np.clip(im, 0, 255) / 255) ** (1 / k), 0, 255); im = np.clip(tambal(im, tb), 0, 255).astype(np.uint8); L.append((im, w, h, i))
    for im, w, h, i in sorted(L, key=lambda q: -q[2]):
        if x + w > TINGGI: x = 0; y += baris + JARAK; baris = 0
        assert y + h <= TINGGI, 'atlas penuh'
        atlas[y:y + h, x:x + w] = im; f, c, p0, p1, H, dlm, atap, dinding, warna, tb = PANEL[slug][i]
        J.append(dict(a=p0, b=p1, h=H, d=dlm, atap=atap, dinding=dinding, warna=warna, uv=[round(v / TINGGI, 5) for v in (x + 1, y + 1, x + w - 1, y + h - 1)])); x += w + JARAK; baris = max(baris, h)
    os.makedirs(ROOT + '/assets/dunia3d/muka', exist_ok=True); o = f'{ROOT}/assets/dunia3d/muka/{slug}'; cv2.imwrite(o + '.webp', atlas, [cv2.IMWRITE_WEBP_QUALITY, 80]); json.dump(J, open(o + '.json', 'w'), separators=(',', ':')); print(slug, len(J), 'muka', y + baris, os.path.getsize(o + '.webp') // 1024, 'KB')
for k in sys.argv[1:] or PANEL: main(k)
