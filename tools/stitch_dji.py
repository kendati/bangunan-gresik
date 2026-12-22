"""Satukan set ubin panorama DJI (PANO0001..0025.JPG) menjadi equirectangular 8192x4096.

Orientasi awal diambil dari metadata gimbal, lalu dihaluskan dengan pencocokan fitur.
Pakai: python tools/stitch_dji.py <folder_ubin> <keluaran.png>
Butuh: opencv-python, numpy
"""
import glob, re, sys
import cv2
import numpy as np

W, H, PAD = 8192, 4096, 512
src, out = sys.argv[1:3]


def rot(yaw, pitch):
    y, p = np.radians([yaw, pitch])
    ry = np.array([[np.cos(y), 0, np.sin(y)], [0, 1, 0], [-np.sin(y), 0, np.cos(y)]])
    rx = np.array([[1, 0, 0], [0, np.cos(p), -np.sin(p)], [0, np.sin(p), np.cos(p)]])
    return ry @ rx  # kamera (x kanan, y bawah, z depan) -> dunia


ims, R = [], []
for f in sorted(glob.glob(src + '/PANO*.JPG')):
    raw = np.fromfile(f, np.uint8)
    t = raw[:200000].tobytes().decode('latin1')
    g = lambda k: float(re.search('Gimbal' + k + r'Degree="([^"]+)"', t)[1])
    ims.append(cv2.imdecode(raw, cv2.IMREAD_REDUCED_COLOR_2))
    R.append((g('Yaw'), g('Pitch')))
head = R[0][0]
R = [rot(y - head, p) for y, p in R]
n, (h, w) = len(ims), ims[0].shape[:2]
f0 = 24 / 43.27 * np.hypot(w, h)  # lensa ekuivalen 24 mm

sift = cv2.SIFT_create(2500)
feats = []
for im in ims:
    k, d = sift.detectAndCompute(cv2.cvtColor(cv2.resize(im, (w // 2, h // 2)), cv2.COLOR_BGR2GRAY), None)
    feats.append((np.array([q.pt for q in k]) * 2 - [w / 2, h / 2] if k else np.zeros((0, 2)), d))


def rays(p, f):
    v = np.c_[p / f, np.ones(len(p))]
    return v / np.linalg.norm(v, axis=1, keepdims=True)


pairs = []
bf = cv2.BFMatcher()
for i in range(n):
    for j in range(i + 1, n):
        if R[i][:, 2] @ R[j][:, 2] < np.cos(np.radians(75)) or min(len(feats[i][0]), len(feats[j][0])) < 10:
            continue
        m = [a for a, b in bf.knnMatch(feats[i][1], feats[j][1], k=2) if a.distance < .75 * b.distance]
        if len(m) < 8:
            continue
        a, b = feats[i][0][[q.queryIdx for q in m]], feats[j][0][[q.trainIdx for q in m]]
        ok = np.linalg.norm(rays(a, f0) @ R[i].T - rays(b, f0) @ R[j].T, axis=1) < np.radians(4)
        if ok.sum() >= 8:
            pairs.append((i, j, a[ok][:150], b[ok][:150]))
print(len(pairs), 'pasangan cocok', flush=True)
f = f0
for it in range(12):
    A, y = np.zeros((3 * n + 1,) * 2), np.zeros(3 * n + 1)
    errs = []
    for i, j, a, b in pairs:
        va, vb = rays(a, f) @ R[i].T, rays(b, f) @ R[j].T
        r = va - vb
        e = np.linalg.norm(r, axis=1)
        errs.append(e)
        wt = 1 / (1 + (e / np.radians(.15)) ** 2)
        df = ((rays(a, f * 1.001) @ R[i].T - rays(b, f * 1.001) @ R[j].T) - r) / .001
        sk = lambda v: np.stack([np.stack([0 * v[:, 0], v[:, 2], -v[:, 1]], 1), np.stack([-v[:, 2], 0 * v[:, 0], v[:, 0]], 1),
                                 np.stack([v[:, 1], -v[:, 0], 0 * v[:, 0]], 1)], 1)
        J = np.zeros((len(a), 3, 3 * n + 1))
        J[:, :, 3 * i:3 * i + 3], J[:, :, 3 * j:3 * j + 3], J[:, :, -1] = sk(va), -sk(vb), df
        J, r = J.reshape(-1, 3 * n + 1), r.reshape(-1)
        ww = np.repeat(wt, 3)
        A += J.T @ (J * ww[:, None])
        y -= J.T @ (r * ww)
    A += np.eye(3 * n + 1) * 2  # menahan ubin langit tanpa fitur tetap di posisi gimbal
    d = np.linalg.solve(A, y)
    R = [cv2.Rodrigues(d[3 * i:3 * i + 3])[0] @ R[i] for i in range(n)]
    f *= 1 + d[-1]
print(f'{n} ubin, {len(pairs)} pasangan, galat median {np.degrees(np.median(np.concatenate(errs))):.3f} derajat, f {f / f0:.4f}', flush=True)

CW = W + 2 * PAD
lon = ((np.arange(CW) - PAD + .5) / W - .5) * 2 * np.pi
lat = (.5 - (np.arange(H) + .5) / H) * np.pi
dirs = np.stack([np.outer(np.cos(lat), np.sin(lon)), np.repeat(-np.sin(lat)[:, None], CW, 1),
                 np.outer(np.cos(lat), np.cos(lon))], -1).astype(np.float32)
best, own = np.zeros((H, CW), np.float32), np.full((H, CW), -1, np.int8)


def project(i):
    r = R[i].astype(np.float32)
    vx, vy, vz = (dirs[..., 0] * r[0, k] + dirs[..., 1] * r[1, k] + dirs[..., 2] * r[2, k] for k in range(3))
    z = np.maximum(vz, 1e-6)
    x, y = vx / z * np.float32(f) + w / 2, vy / z * np.float32(f) + h / 2
    return x, y, np.where(vz > 0, np.minimum(1 - abs(x / w * 2 - 1), 1 - abs(y / h * 2 - 1)), 0)


# Dua lintasan supaya memori cukup di laptop 16 GB: tentukan pemilik piksel dulu, baru warnanya.
for i in range(n):
    edge = project(i)[2]
    m = edge > best
    best[m], own[m] = edge[m], i
print('pemilik piksel selesai', flush=True)
bl = cv2.detail_MultiBandBlender(0, 6)
bl.prepare((0, 0, CW, H))
for i, im in enumerate(ims):
    x, y, edge = project(i)
    c = cv2.remap(im, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    seam = cv2.dilate((own == i).astype(np.uint8) * 255, np.ones((3, 3)))
    bl.feed(c.astype(np.int16), seam & ((edge > 0).astype(np.uint8) * 255), (0, 0))
res, mask = bl.blend(None, None)
res, own = np.clip(res, 0, 255).astype(np.uint8)[:, PAD:PAD + W], own[:, PAD:PAD + W]

# Kutub langit tidak terpotret: teruskan warna langit terdekat dan ratakan ke arah zenit.
top = int(np.max(np.argmax(own >= 0, axis=0))) + 24
row = res[top:top + 16].mean(0)
tile = np.concatenate([row] * 3)
row = cv2.GaussianBlur(tile[None].astype(np.float32), (0, 0), 120, borderType=cv2.BORDER_REPLICATE)[0][W:2 * W]
t = np.linspace(1, 0, top)[:, None, None] ** .7
fill = row[None] * (1 - t) + row.mean(0) * t
a = np.clip((np.arange(top + 80) - top) / 80, 0, 1)[:, None, None]
fill = np.concatenate([fill, np.repeat(row[None], 80, 0)])
res[:top + 80] = (fill * (1 - a) + res[:top + 80] * a).astype(np.uint8)
print('langit diisi sampai lintang', round(90 - top / H * 180, 1), '| heading', head)

# Eksposur langit antar-ubin berbeda; ratakan warnanya di atas cakrawala saja.
def smooth_sky(im, y0=int(H * .445), y1=int(H * .478)):
    small = cv2.resize(im[:y1], (W // 8, y1 // 8), interpolation=cv2.INTER_AREA).astype(np.float32)
    b = cv2.GaussianBlur(np.hstack([small] * 3), (0, 0), sigmaX=75, sigmaY=22, borderType=cv2.BORDER_REPLICATE)[:, W // 8:W // 4]
    b = cv2.resize(b, (W, y1), interpolation=cv2.INTER_CUBIC)
    a = np.clip((y1 - np.arange(y1)) / (y1 - y0), 0, 1)[:, None, None]
    im[:y1] = np.clip(b * a + im[:y1] * (1 - a) + np.random.default_rng(0).normal(0, .6, b.shape) * a, 0, 255)


smooth_sky(res)
cv2.imencode('.png', res)[1].tofile(out)
