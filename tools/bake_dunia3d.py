"""Menyusun data Dunia 3D (assets/dunia3d/<slug>.json) dari Overture Maps (OpenStreetMap, Google, Microsoft; ODbL).
Pakai: python tools/bake_dunia3d.py <raw.pkl>
raw.pkl dibuat dengan mode --ambil: unduhan segmen jalan, bangunan, lahan, dan tempat di sekitar tiap lokasi.
Ketinggian tanah: Copernicus DEM GLO-30 (30 m), dihaluskan supaya atap dan pohon tidak ikut menjadi bukit.
Jalan setapak, tangga, jalan kebun, permukaan, dan lebar ikut diambil bila tercatat. Yang tidak tercatat tidak dibuat; daftarnya ditulis di `catatan`.
Butuh: pyarrow shapely numpy pillow scipy tifffile imagecodecs. Satuan keluaran desimeter, x ke timur, z ke selatan, titik nol di koordinat lokasi."""
import re, sys, os, json, math, pickle, random
from collections import defaultdict
import numpy as np, shapely
from shapely.geometry import LineString, Point, Polygon, MultiPolygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RILIS, R = '2026-12-16.0', 620
seed = json.load(open(ROOT + '/assets/data/seed.json'))
# Posisi di database untuk tiga lokasi yang data cadangannya masih lama diserahkan ke pemakai; di sini cukup koordinat cadangan.
B = {b['slug']: (b['latitude'], b['longitude']) for b in seed['buildings']}

def ambil(path):
    import pyarrow.fs as fs, pyarrow.dataset as ds, pyarrow.compute as pc
    s = fs.S3FileSystem(anonymous=True, region='us-west-2', **({'proxy_options': os.environ['HTTPS_PROXY']} if os.environ.get('HTTPS_PROXY') else {}), **({'tls_ca_file_path': os.environ['SSL_CERT_FILE']} if os.environ.get('SSL_CERT_FILE') else {}))
    dx, dy = 900 / 110400, 900 / 110574
    bx = {k: (lo - dx, la - dy, lo + dx, la + dy) for k, (la, lo) in B.items()}
    X0, Y0, X1, Y1 = (f(v[i] for v in bx.values()) for i, f in enumerate((min, min, max, max)))
    types = {'segment': ('transportation', ['subtype', 'class', 'names', 'road_flags', 'access_restrictions', 'subclass', 'road_surface', 'width_rules', 'sources']), 'building': ('buildings', ['height', 'num_floors', 'class', 'names']), 'land_use': ('base', ['class', 'names', 'source_tags']), 'land': ('base', ['class', 'names', 'source_tags']), 'land_cover': ('base', ['subtype', 'cartography']), 'water': ('base', ['class', 'names']), 'infrastructure': ('base', ['class', 'names', 'source_tags']), 'place': ('places', ['names', 'categories', 'confidence'])}
    out = {}
    for t, (th, cols) in types.items():
        d = ds.dataset(f'overturemaps-us-west-2/release/{RILIS}/theme={th}/type={t}', filesystem=s, format='parquet'); f = pc.field
        rows = d.to_table(filter=(f('bbox', 'xmin') < X1) & (f('bbox', 'xmax') > X0) & (f('bbox', 'ymin') < Y1) & (f('bbox', 'ymax') > Y0), columns=['id', 'geometry', 'bbox'] + cols).to_pylist()
        out[t] = {k: [q for q in rows if q['bbox']['xmin'] < v[2] and q['bbox']['xmax'] > v[0] and q['bbox']['ymin'] < v[3] and q['bbox']['ymax'] > v[1]] for k, v in bx.items()}
    import urllib.request; dem = os.path.join(os.path.dirname(os.path.abspath(path)), 'dem.tif')
    if not os.path.exists(dem): n = 'Copernicus_DSM_COG_10_S08_00_E112_00_DEM'; urllib.request.urlretrieve(f'https://copernicus-dem-30m.s3.amazonaws.com/{n}/{n}.tif', dem)
    pickle.dump((B, out), open(path, 'wb'))

# kelas: [lebar dua arah, lebar satu arah, utama]
KELAS = {'trunk': (13, 7.8, 1), 'primary': (12, 7.6, 1), 'secondary': (9.5, 7.2, 1), 'tertiary': (8, 6.5, 1), 'unclassified': (6, 5, 0), 'residential': (5, 4.4, 0), 'living_street': (4.2, 4, 0), 'service': (5, 4.5, 0), 'motorway': (0, 11, 2)}
KAKI = {'gang': 2.4, 'track': 2.6, 'path': 1.2, 'footway': 1.5, 'steps': 1.6, 'pedestrian': 3.5}  # bukan jalan mobil: [lebar bila tidak tercatat]
URUT = list(KELAS) + list(KAKI)
# Bagian yang dibentuk khusus di src/world3d/landmarks.js, dijiplak dari foto udara tiap lokasi (meter, sama dengan sumbu keluaran).
# kosong: bangunan dan pohon di dalamnya dihapus. tutup: jalan lama di dalamnya dihapus. jalan: jalan baru. taman, plaza: permukaan tambahan. lantai: jumlah lantai bangunan terdekat.
# Merek asli diganti sebutan umum; nama tempat umum dan usaha setempat tetap.
MEREK = [('(?i)indomaret|alfa(mart|midi)', 'Minimarket'), ('(?i)toyota|honda|suzuki|yamaha|vespa|daihatsu|volks', 'Bengkel Otomotif'), ('(?i)\\bbank\\b|bri\\b|bni|btpn|finance|prudential', 'Kantor Bank'), ('(?i)indosat|telkom|tiki\\b|mr\\. montir|rockkids|erha|natasha|rocket chicken|hisana|bhs|pesonna', 'Toko'), ('(?i)vape|tembakau', 'Toko Kelontong')]
def umum(n): return next((g for p, g in MEREK if re.search(p, n)), n)
UBAH = {
    # Menganti dicocokkan dengan foto udara 51 m dan 15 m serta tiga foto di tanah: alun-alunnya tanah terbuka, trotoar ubin hanya di sisi utara ujung barat, tanpa kanstin hitam putih dan tanpa marka.
    'alun-alun-menganti': dict(asli=1, kosong=[[(0, -22), (18, -22), (18, -8), (0, -8)], [(-212, -57), (-201, -57), (-201, -46), (-212, -46)], [(-60, 6), (-20, -8), (8, -14), (28, -20), (37, -6), (37, 13), (0, 13), (-60, 12)]], lebar={'secondary': 7.6, 'tertiary': 6.5}, geser=[((-44, 11.7), (0, 5.2), 26), ((-14, 12.3), (0, 5.3), 26), ((14, 12.6), (0, 5.2), 24), ((38, 13), (1, 4), 14), ((40, 0), (2.4, 0), 12)],
        tanah=[[(-78, -7), (-30, -14.2), (22, -22), (42, -24), (49, 8), (50, 22), (8, 21.5), (-50, 22.6), (-78, 22)]], ubin=[[1.7, (-22.5, 1.6), (-33.5, 4.7), (-45, 8), (-55, 10.2)]]),
    'sekolah-rakyat': dict(asli=1, per={'w704729217': (5, 'urug'), 'w677555914': (4.5, 'urug'), 'w677555772': (5, 'urug')}, kolam=[[(-317.3, 25.0), (-304.1, 25.9), (-323.0, 101.4), (-338.5, 96.7)], [(-327.7, 129.7), (-309.8, 132.0), (-351.2, 273.5), (-365.4, 271.1)], [(-299.4, 264.0), (-238.1, 294.7), (-240.5, 334.7), (-299.4, 320.6)], [(-205.1, 365.4), (-108.4, 384.3), (-113.2, 426.7), (-212.2, 412.5)], [(-99.0, 412.5), (-44.8, 412.5), (-54.2, 459.7), (-103.7, 459.7)], [(87.2, 370.1), (183.9, 356.0), (153.2, 459.7), (82.5, 459.7)], [(-313.5, 134.4), (-266.4, 139.1), (-278.2, 193.3), (-312.6, 183.9)], [(-358.3, 172.1), (-348.9, 174.4), (-372.5, 264.0), (-386.6, 261.7)], [(-155.6, 179.2), (-122.6, 188.6), (-124.0, 194.7), (-157.9, 186.2)], [(-379.5, 54.2), (-365.4, 58.9), (-374.8, 88.2), (-388.0, 84.9)], [(-440.8, 94.3), (-404.1, 106.1), (-414.9, 160.3), (-440.8, 155.6)]],
        lahan={'sawah': [[(-264.0, 148.5), (-190.9, 160.3), (-209.8, 240.5), (-282.9, 219.2)], [(-162.7, 186.2), (-120.2, 200.4), (-153.2, 360.7), (-207.4, 346.5)], [(-417.3, 143.8), (-370.1, 160.3), (-396.0, 259.3), (-437.1, 249.9)], [(-344.2, 252.2), (-294.7, 259.3), (-304.1, 297.0), (-348.9, 285.2)], [(-348.9, -68.4), (-325.3, -63.6), (-339.5, 0.0), (-364.5, -7.1)]], 'terbuka': [[(-115.5, 181.5), (-106.1, 186.2), (-108.4, 242.8), (-101.4, 271.1), (-122.6, 379.5), (-162.7, 372.5), (-134.4, 242.8), (-120.2, 238.1)], [(21.2, -40.1), (96.7, -25.9), (91.9, 7.1), (58.9, 21.2), (30.6, 7.1), (11.8, -2.4)], [(-268.7, -33.0), (-214.5, -25.9), (-221.6, 25.9), (-268.7, 18.9)], [(-348.9, 325.3), (-299.4, 332.4), (-318.2, 426.7), (-370.1, 407.8)], [(-285.2, 358.3), (-216.9, 367.8), (-233.4, 445.5), (-304.1, 429.0)], [(-224.0, 287.6), (-200.4, 292.3), (-205.1, 337.1), (-233.4, 330.0)]], 'kebun': [[(-301.7, 25.9), (-233.4, 30.6), (-249.9, 124.9), (-304.1, 120.2)], [(-190.9, 148.5), (-162.7, 157.9), (-195.7, 271.1), (-219.2, 261.7)]], 'hutan': [[(35.4, 224.0), (110.8, 252.2), (91.9, 332.4), (54.2, 332.4), (21.2, 271.1)]], 'semak': [[(-91.9, 275.8), (-35.4, 292.3), (-40.1, 332.4), (-115.5, 370.1)], [(2.4, 7.1), (87.2, 21.2), (54.2, 68.4), (-2.4, 54.2)], [(-21.2, 224.0), (35.4, 238.1), (35.4, 332.4), (-30.6, 327.7)]]},
        kosong=[[(-202, -42), (-120, -36), (-4, 4), (34, 60), (14, 190), (-4, 238), (-80, 214), (-98, 178), (-246, 142), (-222, 60)]], tutup=1, tanah=[[(-202, -42), (-120, -36), (-4, 4), (34, 60), (14, 190), (-4, 238), (-80, 214), (-98, 178), (-246, 142), (-222, 60)]],
        jalan=[[(-1, 2), (-4, 11), (-19, 56), (-42, 130), (-64, 186)], [(-19, 56), (-52, 45), (-88, 33)], [(-71, -16), (-88, 33), (-96, 60), (-104, 108), (-82, 170), (-64, 186)], [(-88, 33), (-120, 47), (-149, 40)], [(-133, -28), (-149, 40), (-162, 80), (-172, 128)], [(-133, -28), (-71, -16), (-30, 0), (-4, 11)]],
        taman=[[(-10, 215), (-75, 205), (-60, 190), (-20, 200)], [(-126, 66), (-64, 100), (-70, 165), (-122, 160)], [(-52, 88), (-30, 95), (-60, 170), (-75, 165)]]),
    'gresik-universal-science': dict(asli=1, per={'w1449556328': (12, 'blok', 7)}, geser=[((-120, -48), (0, -4), 90)], kaki=[('track', 3, [(-137, 39), (-95, 44), (-50, 51)]), ('path', 1.6, [(-38.1, -63.8), (-41.2, -116.9), (-39.7, -145.0), (-50.6, -163.8), (-49.1, -220.0)])],
        lahan={'sawah': [[(27.5, -137.2), (108.8, -137.2), (102.5, -51.2), (22.8, -55.9)], [(-177.2, -35.6), (-102.2, -27.8), (-108.4, 36.2), (-178.8, 28.4)], [(-86.6, -118.4), (-58.4, -116.9), (-60.0, -57.5), (-100.6, -62.2), (-99.1, -87.2), (-88.1, -85.6)], [(-113.1, -143.4), (-86.6, -141.9), (-88.1, -122.5), (-113.8, -124.7)], [(108.8, -132.5), (158.8, -127.8), (157.2, -96.6), (105.6, -99.7)], [(-66.2, 105.0), (-19.4, 111.2), (-16.2, 176.9), (-69.4, 175.3)], [(-210.0, 117.5), (-166.2, 126.9), (-169.4, 200.3), (-228.8, 195.6)], [(13.4, -191.9), (36.9, -191.9), (33.1, -136.2), (10.3, -137.2)], [(172.2, -45.0), (208.8, -41.9), (205.6, 48.8), (171.2, 48.8)]], 'terbuka': [[(-35.0, -134.1), (27.5, -135.6), (22.8, -55.9), (-38.1, -62.2)], [(52.5, -51.2), (113.4, -48.1), (108.8, 15.9), (47.8, 14.4)], [(46.2, 15.9), (108.8, 19.1), (107.2, 62.8), (44.7, 58.1)], [(113.4, -41.9), (172.8, -37.2), (171.2, 67.5), (108.8, 62.8)], [(54.1, 64.4), (107.2, 69.1), (102.5, 162.8), (54.1, 159.7)], [(108.8, 69.1), (168.1, 70.6), (166.6, 145.6), (105.6, 144.1)], [(-199.1, -38.8), (-177.2, -37.2), (-180.3, 30.0), (-202.2, 26.9)], [(-180.3, 37.8), (-55.3, 48.8), (-58.4, 78.4), (-111.6, 73.8), (-81.9, 76.9), (-86.6, 123.8), (-103.8, 134.7), (-116.2, 120.6), (-185.0, 111.2)], [(-211.6, -155.9), (-141.2, -146.6), (-144.4, -129.4), (-213.1, -137.2)], [(-139.7, -145.0), (-85.0, -140.3), (-58.4, -137.2), (-58.4, -118.4), (-141.2, -120.0)], [(-172.5, -96.6), (-100.6, -90.3), (-102.2, -62.2), (-172.5, -70.0)], [(36.9, -193.4), (74.4, -191.9), (71.2, -138.8), (33.8, -137.2)], [(75.9, -201.2), (115.0, -198.1), (163.4, -162.2), (161.9, -127.8), (72.8, -140.3)], [(-94.4, -185.6), (-50.6, -182.5), (-56.9, -155.9), (-100.6, -159.1)]], 'kebun': [[(-20.9, 62.8), (33.8, 61.2), (43.1, 105.0), (36.9, 139.4), (-13.1, 133.1)]], 'semak': [[(-103.8, -38.8), (-53.8, -32.5), (-55.3, 42.5), (-105.3, 40.9)], [(-78.8, 176.9), (199.4, 176.9), (190.0, 217.5), (-81.9, 217.5)], [(-80.3, 80.0), (-53.8, 58.1), (-44.4, 80.0), (-41.2, 105.0), (-67.8, 103.4)]], 'hutan': [[(-44.4, 55.0), (-20.9, 58.1), (-13.1, 120.6), (-38.1, 120.6)], [(-13.1, 133.1), (43.1, 133.1), (58.8, 155.0), (52.5, 173.8), (-13.1, 176.9)], [(21.2, 59.7), (52.5, 64.4), (49.4, 101.9), (36.9, 95.6)]]},
        kosong=[[(-52, -57), (52, -52), (46, 65), (-60, 53)]], taman=[[(-50, -55), (50, -50), (44, 62), (-58, 51)]], jalan=[[(-49, -36), (-38, -33), (-26, -44), (-2, -47)]]),
    'giri-kedaton': dict(asli=1, ganti={'w655636557': 'pedestrian'}, kosong=[[(-52, -48), (12, -44), (28, -4), (30, 34), (-34, 40), (-56, 10)]], taman=[[(-52, -48), (12, -44), (28, -4), (30, 34), (-34, 40), (-56, 10)]]),
    'kantor-dckpkp': dict(asli=1, marka={'trunk'}, kanstin={'trunk'}, median={'trunk'}, kosong=[[(40, -9), (66, -5), (58, 22), (38, 14)], [(-34, -16), (18, -18), (20, 14), (-34, 14)], [(25, -13), (39, -13), (39, -1), (25, -1)]], plaza=[[(-34, -15), (40, -20), (44, 14), (-34, 16)]]),
    'mini-soccer': dict(asli=1, marka={'trunk'}, kanstin={'trunk'}, median={'trunk'}, kosong=[[(-37, 4), (30, -5), (37, 42), (-30, 51)]], plaza=[[(-37, 4), (30, -5), (37, 42), (-30, 51)]], lantai=[(55, 122, 19), (0, 128, 21), (-30, 100, 4)]),
    'puskesmas-industri': dict(asli=1, kosong=[[(-17, -5), (4, 13), (12, 3), (-8, -13)]]),
    'gelora-joko-samudro': dict(asli=1, lantai=[(-138.2, -60.7, 1)], kosong=[[(-124, -40), (-70, -130), (0, -125), (70, -70), (95, 0), (60, 80), (0, 105), (-70, 70), (-115, 50)]], plaza=[[(-150, -84), (-112, -96), (-104, -40), (-128, -30)]]),
    'pudak-galeri': dict(asli=1, kosong=[[(-8, -10), (13, -11), (14, 11), (-7, 12)]]),
    # Alun-Alun Gresik dijiplak dari foto udara 40 m: pendopo segi lima di tengah, plaza bata di selatan, taman rimbun di utara, dan pagar lengkung putih. Jalan kelilingnya tanpa marka dan tanpa kanstin hitam putih.
    'alun-alun-gresik': dict(asli=1, kosong=[[(-58, -58), (66, -46), (64, 58), (-70, 34)]], taman=[[(-47.6, -50.8), (66, -31.5), (64, 11), (5, 3), (-16, -1), (-55.8, -3)]],
        plaza=[[(-55.8, -3), (-16, -1), (5, 3), (64, 11), (61.5, 54), (-61.8, 33.1)], [(-78, 41), (-61.8, 33.1), (61.5, 54), (70, 67), (-58, 45)], [(-78, 41), (-61.8, 33.1), (-47.6, -50.8), (-60, -60), (-62, -58), (-71, -4), (-76, 23)], [(66, -31.5), (61.5, 54), (70, 67), (74, 15), (75, -49)], [(-60, -60), (-47.6, -50.8), (66, -31.5), (75, -49), (1, -59), (-9, -60)]],
        kaki=[('footway', 3, [(-3, -50), (-3, -44), (-5, -12)]), ('footway', 2.2, [(-50, -4), (-34, -17), (-22, -27), (-3, -31), (16, -26), (32, -12), (44, 5)])]),
    'pendopo-rumah-dinas-bupati': dict(asli=1, kosong=[[(-12, -12), (13, -11), (12, 11), (-11, 11)], [(-42.3, -135.5), (81.7, -123.5), (79.7, -19.5), (-54.3, -43.5)]], taman=[[(-31.9, -128.3), (81.7, -109.0), (79.7, -66.5), (20.7, -74.5), (-0.3, -78.5), (-40.1, -80.5)]],
        plaza=[[(-24, -20), (28, -12), (27, 10), (-26, 9)], [(-34, -31), (36, -19), (28, -12), (-24, -20)], [(-40.1, -80.5), (-0.3, -78.5), (20.7, -74.5), (79.7, -66.5), (77.2, -23.5), (-46.1, -44.4)], [(-62.3, -36.5), (-46.1, -44.4), (77.2, -23.5), (85.7, -10.5), (-42.3, -32.5)]]),
    'gedung-nasional-indonesia': dict(asli=1, kosong=[[(-28, -12), (22, -9), (21, 8), (-28, 4)]], plaza=[[(-28, 4), (22, 8), (20, 14), (-28, 11)]]),
}
dm = lambda v: int(round(v * 10))
def flat(coords): return [dm(v) for p in coords for v in p]
def polys(g):
    if g.is_empty: return []
    return [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'Polygon' and p.area > 1.5]
def rings(g): return [[flat(r.coords[:-1]) for r in (p.exterior, *p.interiors) if abs(Polygon(r).area) > .6] for p in polys(g)]

def warna_atap(slug, pusat):
    """Warna atap dibaca dari foto udara lokasi itu, bila ada di repositori."""
    from PIL import Image
    shots = [s for b in seed['buildings'] if b['slug'] == slug for s in seed['scenes'] if s['building_id'] == b['id'] and s['provider'] == 'local_pannellum' and (s['altitude_m'] or 0) > 18 and not s['settings'].get('past_of') and 'malam' not in s['slug'] and 'konstruksi' not in s['slug'] and s.get('latitude')]
    if not shots or slug == 'mini-soccer': return lambda x, z, h: None
    s = max(shots, key=lambda q: -abs(q['altitude_m'] - 80)); im = np.asarray(Image.open(ROOT + '/' + s['panorama_url']).convert('RGB')); H, W = im.shape[:2]
    cx, cz = pusat(s['longitude'], s['latitude'])
    def f(x, z, h):
        dx, dz = x - cx, z - cz; r = math.hypot(dx, dz)
        if r > s['altitude_m'] * 9: return None
        yaw = math.degrees(math.atan2(dx, -dz)) - s['heading']; pitch = math.degrees(math.atan2(h - s['altitude_m'], max(r, .1)))
        u, v = int(((yaw + 180) % 360) / 360 * W), int((90 - pitch) / 180 * H)
        c = np.median(im[max(0, v - 4):v + 5, max(0, u - 4):u + 5].reshape(-1, 3), axis=0)
        return None if c[1] > c[0] * 1.04 or c.sum() < 120 else [int(q) for q in c]  # hijau berarti tertutup pohon
    return f

def tinggi(slug, dem, datar, besar):
    """Ketinggian tanah tiap 20 m, desimeter, relatif terhadap titik nol. Bagian di `datar` (tapak bangunan khas) tepat nol."""
    import tifffile; from scipy.ndimage import map_coordinates, gaussian_filter, percentile_filter
    D = tifffile.imread(dem).astype(float); la, lo = B[slug]; S, n = 20, 67; g = (np.arange(n + 40) - (n + 39) / 2) * S; X, Z = np.meshgrid(g, g)
    h = map_coordinates(D, [(-7 - (la - Z / 110574)) * D.shape[0] - .5, (lo + X / (111320 * math.cos(math.radians(la))) - 112) * D.shape[1] - .5], order=1)
    h = percentile_filter(h, 30, size=5); P = shapely.points(X, Z); w = np.where(shapely.intersects(besar.buffer(18), P), .02, 1.)
    h = gaussian_filter(h * w, 3.2) / gaussian_filter(w, 3.2); c = (n + 39) // 2; far = shapely.distance(datar, P); h0 = np.average(h, weights=np.exp(-(far / 25) ** 2)); h = h - h0
    k = np.clip((far - 22) / 50, 0, 1); h = h * k * k * (3 - 2 * k); h = h[20:20 + n, 20:20 + n]
    return dict(s=S, n=n, h=[int(round(v * 10)) for v in h.ravel()])

def potong(g): return [v for v in (g.geoms if hasattr(g, 'geoms') else [g]) if v.geom_type == 'LineString' and v.length > .8]
def jenis(e): return {'gang': 'gang', 'track': 'kebun', 'path': 'setapak', 'footway': 'ubinkaki', 'pedestrian': 'ubinkaki', 'steps': 'tangga'}.get(e['k'], 'kebun') if not (e['k'] in ('path', 'footway') and e.get('muka') == 'unpaved') else 'setapak'
TUTUP = {'forest': 'hutan', 'shrub': 'semak', 'grass': 'semak', 'crop': 'sawah', 'barren': 'terbuka'}
def tutupan(slug, o, to): # tutupan lahan ESA WorldCover (10 m) lewat Overture, tingkat paling rinci
    g = defaultdict(list)
    for q in o.get('land_cover', {}).get(slug, []):
        if (q['cartography'] or {}).get('max_zoom', 15) >= 15 and q['subtype'] in TUTUP: v = to(shapely.from_wkb(q['geometry'])).buffer(0); g[TUTUP[q['subtype']]].append(v)
    return {k: unary_union(v) for k, v in g.items()}

def lebar_asli(slug, o, edges, to, ub, catatan):
    """Lebar jalan kecil diukur dari jarak antar bangunan di kiri kanannya. Jalan kecil tanpa rumah yang melintasi kebun atau sawah tidak diberi aspal."""
    rumah = [p for q in o['building'][slug] for p in polys(to(shapely.from_wkb(q['geometry'])).buffer(0)) if p.area >= 9]; T, lc = STRtree(rumah), tutupan(slug, o, to); hijau = unary_union([lc[k] for k in ('hutan', 'semak', 'sawah') if k in lc] or [Polygon()]); shapely.prepare(hijau)
    for e in edges:
        k, l = e['k'], e['l']
        if e.get('lbr'): e['w'] = float(e['lbr'])
        elif k in ub.get('lebar', {}): e['w'] = ub['lebar'][k] * (.75 if e['one'] else 1)
        elif k in KAKI: e['w'] = KAKI[k]
        if k not in ('residential', 'living_street', 'service', 'unclassified') or e['osm'] in ub.get('per', {}): continue
        ws, dekat, n = [], 0, max(2, int(l.length / 6))
        for i in range(n):
            a = l.interpolate((i + .5) / n, True); b = l.interpolate(min(1, (i + .5) / n + .01), True); dx, dz = b.x - a.x, b.y - a.y; m = math.hypot(dx, dz) or 1; side = []
            for g in (1, -1):
                r = LineString([(a.x, a.y), (a.x - dz / m * 12 * g, a.y + dx / m * 12 * g)]); d = [r.intersection(rumah[j]).distance(a) for j in T.query(r) if r.intersects(rumah[j])]; side.append(min(d) if d else None)
            dekat += len(T.query(a.buffer(22), 'intersects')) > 0
            if None not in side: ws.append(sum(side))
        e['rumah'] = dekat / n; bebas = float(np.percentile(ws, 35)) if len(ws) >= max(2, n * .3) else None
        dasar = {'residential': 3.4, 'living_street': 3.4, 'service': 3.6, 'unclassified': 4.6}[k]
        if not e.get('lbr'): e['w'] = round(min(dasar + .8, max(1.6, bebas - .7)), 1) if bebas is not None and bebas > 1 else dasar
        hij = l.intersection(hijau).length / max(.1, l.length); c = l.interpolate(.5, True)
        if e['muka'] == 'unpaved' or k != 'unclassified' and e['muka'] != 'paved' and e['rumah'] < .3 and hij > .5 and l.length > 25:
            e['k'] = 'track'; e['w'] = min(e['w'], 3); catatan.append([e['osm'], k, [round(c.x), round(c.y)], round(l.length), 'tercatat tanpa perkerasan' if e['muka'] == 'unpaved' else 'melintasi lahan hijau tanpa rumah; permukaan tidak tercatat, dibuat jalan tanah'])
        elif k in ('residential', 'living_street') and e['w'] < 2.7: e['k'] = 'gang'

def lahan_asli(slug, o, to, ring, jalan, solid, lu, ub):
    lc, L = tutupan(slug, o, to), {k: [] for k in ('kebun', 'sawah', 'hutan', 'semak', 'terbuka')}
    P = {'orchard': 'kebun', 'plant_nursery': 'kebun', 'vineyard': 'kebun', 'farmland': None, 'meadow': 'semak', 'grass': 'semak', 'scrub': 'semak', 'shrub': 'semak', 'heath': 'semak', 'forest': 'hutan', 'wood': 'hutan', 'bare_rock': 'terbuka', 'sand': 'terbuka', 'brownfield': 'terbuka', 'construction': 'terbuka'}
    for t in ('land_use', 'land'):
        for q in o[t][slug]:
            if P.get(q['class']): L[P[q['class']]].append(to(shapely.from_wkb(q['geometry'])).buffer(0).intersection(ring))
    # Poligon farmland di OSM sering menutup satu kecamatan, jadi dipakai hanya di tempat yang tutupan lahannya juga ladang.
    for k, v in lc.items(): L[k].append(v.intersection(ring))
    tapak = unary_union([Polygon(p) for p in ub.get('kosong', [])] or [Polygon()]).buffer(1); L = {k: [g.buffer(0).difference(tapak) for g in v] for k, v in L.items()}  # tapak bangunan khas dibentuk dari foto
    L['terbuka'] += [Polygon(p) for p in ub.get('tanah', [])]; foto = ub.get('lahan', {}); semua = unary_union([Polygon(p) for v in foto.values() for p in v] or [Polygon()])
    for k in L: L[k] = [g.buffer(0).difference(semua) for g in L[k]] + [Polygon(p).buffer(0) for p in foto.get(k, [])] if foto else L[k]  # yang terlihat di foto mengalahkan data satelit
    out, sisa = {}, unary_union([jalan.buffer(.15), solid.buffer(.6), lu['air'], lu['lapangan']])
    for k in ('terbuka', 'kebun', 'hutan', 'semak', 'sawah'): g = unary_union(L[k] or [Polygon()]).buffer(0).difference(sisa).simplify(.5).buffer(0); out[k] = g; sisa = sisa.union(g); shapely.prepare(out[k])
    return out

def pagar_asli(o, slug, to, ring):
    """Pagar, tembok, dan portal yang tercatat: [jenis, garis]."""
    r = []
    for q in o['infrastructure'][slug]:
        g = to(shapely.from_wkb(q['geometry']))
        if q['class'] in ('gate', 'swing_gate', 'lift_gate', 'bollard', 'fence', 'wall', 'hedge', 'retaining_wall', 'guard_rail') and ring.contains(g): r.append([q['class'], flat(g.coords if g.geom_type in ('Point', 'LineString') else g.exterior.coords if g.geom_type == 'Polygon' else [])])
    return r

def lokasi(slug, o, dem=None):
    la0, lo0 = B[slug]; mx, mz = 111320 * math.cos(math.radians(la0)), 110574
    xy = lambda lo, la: ((lo - lo0) * mx, (la0 - la) * mz)
    to = lambda g: shapely.transform(g, lambda a: np.column_stack([(a[:, 0] - lo0) * mx, (la0 - a[:, 1]) * mz]))
    ring = Point(0, 0).buffer(R); rnd = random.Random(slug)
    # ---- jalan: potong di titik yang dipakai bersama
    seg, use = [], defaultdict(int)
    for q in o['segment'][slug]:
        k = q['class']; k = {'unknown': 'service'}.get(k, k)
        if k == 'cycleway' or k == 'bridleway': k = 'path'
        ub = UBAH.get(slug, {}); asli = ub.get('asli')
        k = ub.get('ganti', {}).get(next((r['record_id'].split('@')[0] for r in q.get('sources') or [] if r.get('record_id')), ''), k)
        if q['subtype'] != 'road' or k not in KELAS and not (asli and k in KAKI): continue
        c = list(shapely.from_wkb(q['geometry']).coords); one = 0
        for a in q['access_restrictions'] or []:
            h = (a.get('when') or {}).get('heading')
            if a['access_type'] == 'denied' and h and not (a['when'].get('mode') or a['when'].get('during')): one = 1 if h == 'backward' else -1
        if one < 0: c = c[::-1]
        for f in q['road_flags'] or []:
            if 'is_link' in (f['values'] or []) and k == 'motorway': k = 'motorway'
        c = [(round(a, 7), round(b, 7)) for a, b in c]
        for i, p in enumerate(c): use[p] += 1 + (i in (0, len(c) - 1))
        muka = next((r['value'] for r in q.get('road_surface') or []), None); lbr = next((r['value'] for r in q.get('width_rules') or []), None)
        seg.append((k, one != 0, (q['names'] or {}).get('primary'), c, muka, lbr, next((r['record_id'].split('@')[0] for r in q.get('sources') or [] if r.get('record_id')), '')))
    nodes, edges, names = {}, [], []
    def node(p): return nodes.setdefault(p, len(nodes))
    for k, one, nm, c, muka, lbr, osm in seg:
        s = 0
        for i in range(1, len(c)):
            if i == len(c) - 1 or use[c[i]] > 1:
                part = [xy(*p) for p in c[s:i + 1]]; l = LineString(part)
                if l.distance(Point(0, 0)) < R - 5 and l.length > .5:
                    if nm and nm not in names: names.append(nm)
                    edges.append(dict(k=k, one=one, n=names.index(nm) if nm else -1, a=node(c[s]), b=node(c[i]), l=l, p=part, muka=muka, lbr=lbr, osm=osm))
                s = i
    ub = UBAH.get(slug, {}); void = unary_union([Polygon(p) for p in ub.get('kosong', [])] or [Polygon()])
    if ub.get('tutup'): edges = [e for e in edges if e['l'].intersection(void).length < e['l'].length * .5]
    if ub.get('jalan'):
        have = {v: xy(*k) for k, v in nodes.items() if any(v in (e['a'], e['b']) for e in edges)}; new = {}
        def titik(p):
            if p not in new:
                v = min(have, key=lambda q: math.dist(have[q], p)); near = len(new) == 0 or math.dist(have[v], p) < 3
                new[p] = (v, have[v]) if near and math.dist(have[v], p) < 40 else (nodes.setdefault((lo0 + p[0] / mx, la0 - p[1] / mz), len(nodes)), p)
            return new[p]
        for ln in ub['jalan']:
            for p, q in zip(ln, ln[1:]): (a, pa), (b, pb) = titik(p), titik(q); edges.append(dict(k='service', muka='paved', osm='', lbr=None, one=False, n=-1, a=a, b=b, l=LineString([pa, pb]), p=[pa, pb]))
    catatan = []
    # Jalan tanah dan setapak yang terlihat di foto udara tetapi tidak ada di data.
    for k, w, ln in ub.get('kaki', []): edges.append(dict(k=k, muka='', osm='foto', lbr=w, one=False, n=-1, **{q: nodes.setdefault((lo0 + v[0] / mx, la0 - v[1] / mz), len(nodes)) for q, v in (('a', ln[0]), ('b', ln[-1]))}, l=LineString(ln), p=ln))
    # Garis jalan yang meleset dari foto digeser ke tempatnya di foto (dx, dz di dalam radius, memudar ke tepi).
    def sesuai(x, z):
        g = [(max(0, 1 - ((x - a) ** 2 + (z - c) ** 2) / r ** 2) ** 2 * 1.8, v) for (a, c), v, r in ub.get('geser', [])]; m = max(1, sum(t for t, _ in g)); x, z = x + sum(t * v[0] for t, v in g) / m, z + sum(t * v[1] for t, v in g) / m
        return x, z
    if ub.get('geser'):
        for e in edges: e['l'] = LineString([sesuai(*p) for p in (e['l'].segmentize(5) if e['l'].distance(Point(0, 0)) < 90 else e['l']).coords])
    if asli: edges = [e for e in edges if e['k'] not in KAKI or e['osm'] == 'foto' or e['l'].intersection(void).length < e['l'].length * .6]  # di dalam tapak bangunan khas, tangga dan undakannya sudah dibentuk di landmarks.js
    if asli: lebar_asli(slug, o, edges, to, ub, catatan)
    khas = {'blok': [], 'urug': []}  # jalan yang di foto berpaving atau hanya tanah: tetap jalan mobil, permukaannya mengikuti foto
    for e in edges:
        q = ub.get('per', {}).get(e['osm'])
        if q: e['w'] = q[0]; e['baris'] = q[2:]; khas[q[1]].append(e['l'].buffer(q[0] / 2, quad_segs=3))
    wide = lambda e: e.get('w') or KELAS[e['k']][1 if e['one'] else 0]
    drive = [e for e in edges if e['k'] in KELAS and KELAS[e['k']][2] < 2 ]; kaki = [e for e in edges if e['k'] in KAKI]
    main = unary_union([e['l'].buffer(wide(e) / 2, quad_segs=3) for e in drive if KELAS[e['k']][2] == 1]).buffer(.3 if ub.get('median') else 1.2, quad_segs=2).buffer(-.3 if ub.get('median') else -1.2, quad_segs=2).intersection(ring).simplify(.12)
    small = unary_union([e['l'].buffer(wide(e) / 2, quad_segs=2) for e in drive if KELAS[e['k']][2] == 0]).buffer(.8, quad_segs=2).buffer(-.8, quad_segs=2).intersection(ring).simplify(.15)
    road = main.union(small)
    # median sempit di antara dua jalur diisi taman
    ada = lambda n, e: not asli or e['k'] in ub.get(n, ())  # marka, kanstin, trotoar, median: hanya kelas jalan yang terlihat memilikinya di foto
    punya = lambda n: main if not asli else main.intersection(unary_union([e['l'].buffer(wide(e) / 2 + .6) for e in drive if ada(n, e)] or [Polygon()]))
    gap = Polygon() if asli and not ub.get('median') else main.buffer(4.5, quad_segs=2).buffer(-4.5, quad_segs=2).difference(road.buffer(.05)).buffer(-.35).buffer(.35)
    small = small.difference(main)
    # ---- jalan yang bukan jalan mobil: gang, jalan kebun, setapak, tangga
    jalur = {j: unary_union([e['l'].buffer(wide(e) / 2, quad_segs=2, cap_style='round' if j != 'tangga' else 'flat') for e in kaki if jenis(e) == j] or [Polygon()]).intersection(ring).simplify(.08) for j in ('gang', 'kebun', 'setapak', 'ubinkaki', 'tangga')}
    jalur['tangga'] = jalur['tangga'].difference(road); sudah = road.union(jalur['tangga'])
    for j in ('gang', 'ubinkaki', 'kebun', 'setapak'): jalur[j] = jalur[j].difference(sudah); sudah = sudah.union(jalur[j].buffer(.01))
    road0 = road; blok = unary_union(khas['blok'] + [Polygon()]).intersection(ring); urug = unary_union(khas['urug'] + [Polygon()]).difference(main).difference(blok).intersection(ring)
    if asli: road = road.union(jalur['gang'])
    # ---- bangunan
    warna = warna_atap(slug, xy); blds, keep = [], []
    rb = road.buffer(.4); shapely.prepare(rb); shapely.prepare(main)
    signs = [(Point(xy(*shapely.from_wkb(q['geometry']).coords[0])), q) for q in o['place'][slug] if (q['confidence'] or 0) > .55 and q['names']]
    for q in o['building'][slug]:
        g = to(shapely.from_wkb(q['geometry']))
        for p in polys(g if g.is_valid else g.buffer(0)):
            d = p.centroid.distance(Point(0, 0))
            if d > R - 15 or p.area < 9: continue
            if void.contains(p.centroid): continue
            if rb.intersects(p):
                cut = polys(p.difference(rb))
                if not cut: continue
                c = max(cut, key=lambda v: v.area)
                if c.area < p.area * .6 or c.area < 9: continue
                p = c
            p = p.simplify(.45)
            if p.geom_type != 'Polygon' or p.area < 9: continue
            p = shapely.geometry.polygon.orient(Polygon(p.exterior), 1); r = p.minimum_rotated_rectangle
            if r.geom_type != 'Polygon': continue
            rc = list(r.exterior.coords); e0 = math.dist(rc[0], rc[1]); e1 = math.dist(rc[1], rc[2]); i = 0 if e0 >= e1 else 1
            ang = math.atan2(rc[i + 1][1] - rc[i][1], rc[i + 1][0] - rc[i][0]); L, W = max(e0, e1), min(e0, e1); fill = p.area / max(1, L * W)
            near = main.distance(p); f = q['num_floors']; h = q['height']
            lv = int(f) if f else max(1, round(h / 3.4)) if h else (2 if rnd.random() < (.5 if near < 14 else .16) else 1) if p.area < 500 else rnd.choice([1, 2, 2, 3]) if near < 25 and p.area < 1400 else 1
            c = p.centroid; w = warna(c.x, c.y, lv * 3.4 + 1)
            keep.append(p); blds.append([flat(p.exterior.coords[:-1]), lv, round(fill, 2), [dm(r.centroid.x), dm(r.centroid.y), dm(L), dm(W), round(ang, 3)], int(min(99, near)), w or 0, (q['names'] or {}).get('primary') or ''])
    for x, z, n in ub.get('lantai', []): blds[min(range(len(keep)), key=lambda i: keep[i].distance(Point(x, z)) + keep[i].centroid.distance(Point(x, z)) * .1)][1] = n
    tree = STRtree(keep) if keep else None
    # ---- nama usaha asli ditaruh di bangunan terdekat yang menghadap jalan
    pl, used = [], set()
    for p, q in sorted(signs, key=lambda s: -s[1]['confidence']):
        n = q['names']['primary']; i = tree.nearest(p) if tree else None
        if i is None or i in used or keep[i].distance(p) > 8 or blds[i][4] > 16 or not 3 < len(n) < 27 or not all(ord(ch) < 0x250 for ch in n): continue
        used.add(i); pl.append([int(i), n.strip()])
        if len(pl) > 90: break
    # ---- lahan
    land = {'air': [], 'sawah': [], 'taman': [], 'lapangan': []}
    for t in ('water', 'land_use', 'land'):
        for q in o[t][slug]:
            g = to(shapely.from_wkb(q['geometry']))
            k = 'air' if t == 'water' and q['class'] not in ('ocean', 'strait') or q['class'] == 'wetland' else {'farmland': 'sawah', 'park': 'taman', 'cemetery': 'taman', 'wood': 'taman', 'pitch': 'lapangan', 'grass': 'taman'}.get(q['class'])
            if not k: continue
            if g.geom_type in ('LineString', 'MultiLineString'): g = g.buffer(2.2 if k == 'air' else 0)
            g = g.buffer(0).intersection(ring)
            if not g.is_empty: land[k].append(g)
    land['air'] += [Polygon(p).buffer(0) for p in ub.get('kolam', [])]
    land['taman'] += [Polygon(p) for p in ub.get('taman', [])]; plaza = unary_union([Polygon(p) for p in ub.get('plaza', [])] or [Polygon()]).difference(road.buffer(.1))
    solid = unary_union(keep).buffer(.5) if keep else Polygon(); walk = main.buffer(2, quad_segs=2).difference(road).difference(solid).intersection(ring)
    if asli: walk = punya('trotoar').buffer(2, quad_segs=2).difference(sudah).difference(solid).intersection(ring) if ub.get('trotoar') else Polygon()
    lu = {k: unary_union(v).difference(road.buffer(2.2)).difference(solid if k == 'air' else Polygon()).simplify(.6) for k, v in land.items()}
    kerb = main.boundary.difference(small.buffer(.6)).difference(ring.boundary.buffer(1))
    if asli: kerb = kerb.intersection(punya('kanstin').buffer(.3)) if ub.get('kanstin') else LineString()
    kerb = [flat(l.coords) for l in (kerb.geoms if hasattr(kerb, 'geoms') else [kerb]) if l.length > .6]
    # ---- marka: garis tengah jalan utama, dihentikan di persimpangan
    deg = defaultdict(list)
    for e in drive: deg[e['a']].append(e); deg[e['b']].append(e)
    pos = {v: xy(*k) for k, v in nodes.items()}
    cut = unary_union([Point(pos[n]).buffer(max(wide(e) for e in l) / 2 + 3) for n, l in deg.items() if len(l) > 2 and sum(KELAS[e['k']][2] for e in l) > 2] or [Polygon()])
    marks = []
    for e in drive:
        if KELAS[e['k']][2] != 1 or not ada('marka', e): continue
        g = e['l'].difference(cut).intersection(ring)
        for l in (g.geoms if hasattr(g, 'geoms') else [g]):
            if l.length > 3: marks.append(flat(l.simplify(.1).coords))
    lahan = lahan_asli(slug, o, to, ring, sudah.union(blok).union(urug), solid, lu, ub) if asli else {}
    # ---- pohon: tepi jalan, taman, dan pekarangan yang kosong
    trees = []; free = unary_union([road.buffer(.9), sudah.buffer(.5), *[Polygon(p) for p in ub.get('tanah', [])], solid.buffer(.4), lu['air'], lu['lapangan'], void, plaza]); shapely.prepare(free)
    def plant(x, z, s, kind):
        if not free.intersects(Point(x, z)) and x * x + z * z < (R - 20) ** 2: trees.append([dm(x), dm(z), dm(s), kind])
    for e in drive:
        m = KELAS[e['k']][2]; s = rnd.uniform(0, 12)
        while s < e['l'].length:
            a, b = e['l'].interpolate(s), e['l'].interpolate(s + .5); dx, dz = b.x - a.x, b.y - a.y; n = math.hypot(dx, dz) or 1
            for side in (-1, 1):
                if rnd.random() < ((.3 if m else .12) if asli else .62 if m else .25): o2 = wide(e) / 2 + (1.45 if m else 1.3); plant(a.x - dz / n * o2 * side, a.y + dx / n * o2 * side, rnd.uniform(5, 9.5) if m else rnd.uniform(3, 6.5), 0 if rnd.random() < .84 else 1)
            s += rnd.uniform(11, 19) if m else rnd.uniform(16, 34)
    for e in drive:  # jalan yang di foto diapit deretan pohon
        for jarak in e.get('baris') or []:
            for side in (-1, 1):
                g = e['l'].parallel_offset(wide(e) / 2 + 1.6, 'left' if side < 0 else 'right')
                for i in range(int(g.length / jarak)): q = g.interpolate(i * jarak + rnd.uniform(0, 1.5)); plant(q.x, q.y, rnd.uniform(4, 6), 0)
    for p in polys(gap):
        for _ in range(int(p.area / 34)):
            x0, z0, x1, z1 = p.bounds; q = Point(rnd.uniform(x0, x1), rnd.uniform(z0, z1))
            if p.contains(q): trees.append([dm(q.x), dm(q.y), dm(rnd.uniform(4, 7)), 1 if rnd.random() < .4 else 0])
    farm = lu['sawah']; shapely.prepare(farm); park = lu['taman']; shapely.prepare(park)
    for _ in range(5200 if asli else 2600):
        a, r = rnd.uniform(0, 2 * math.pi), R * math.sqrt(rnd.random()); x, z = r * math.cos(a), r * math.sin(a); q = Point(x, z)
        if farm.intersects(q) and rnd.random() > .05: continue
        if asli:
            p = next((v for k, v in (('hutan', .95), ('kebun', .8), ('semak', .3), ('sawah', .03), ('terbuka', .02)) if lahan[k] is not None and lahan[k].intersects(q)), .22)
            if rnd.random() < p: plant(x, z, rnd.uniform(4, 9.5), 0 if rnd.random() < .86 else 1)
            continue
        if park.intersects(q) or rnd.random() < .3: plant(x, z, rnd.uniform(4, 9), 0 if rnd.random() < .8 else 1)
    out = dict(r=R, nama=names, kelas=URUT, simpul=[v for i in range(len(nodes)) for v in map(dm, pos[i])],
               jalan=[[URUT.index(e['k']), int(e['one']), dm(wide(e)), e['n'], e['a'], e['b'], flat(e['l'].simplify(.08).coords)] for e in edges],
               aspal=rings(main), gang=rings(small.difference(blok).difference(urug)), trotoar=rings(walk.simplify(.12)), median=rings(gap), plaza=rings(plaza.union(blok.difference(main))), **{k: rings(v) for k, v in lu.items()}, marka=marks, kanstin=kerb, bangunan=blds, usaha=[[i, umum(n)] for i, n in pl], pohon=trees)
    if asli:
        out.update(asli=1, sawah=rings(lahan['sawah']), kebun=rings(lahan['kebun']), hutan=rings(lahan['hutan']), semak=rings(lahan['semak']), terbuka=rings(lahan['terbuka'].union(urug)), jalur={k: rings(v) for k, v in jalur.items()},
                   garis=[[jenis(e), dm(wide(e)), int(e.get('pegangan', 0)), int(e.get('ramp', 0)), flat(v.simplify(.08).coords)] for e in kaki if jenis(e) in ('kebun', 'tangga') for v in potong(e['l'].difference(road0.buffer(.2)))], ubin=[[dm(u[0]), flat(u[1:])] for u in ub.get('ubin', [])], pagar=pagar_asli(o, slug, to, ring))
        if dem: out['tinggi'] = tinggi(slug, dem, unary_union([void, Point(0, 0).buffer(12)]), unary_union([p for p in keep if p.area > 1500] or [Polygon()]))
        json.dump(catatan, open(os.path.join(os.path.dirname(dem or '/tmp/x'), f'catatan-{slug}.json'), 'w'), indent=1, ensure_ascii=False); print('\n'.join(map(str, catatan)))
    f = f'{ROOT}/assets/dunia3d/{slug}.json'; json.dump(out, open(f, 'w'), separators=(',', ':'), ensure_ascii=False)
    print(slug, os.path.getsize(f) // 1024, 'KB', len(edges), 'jalan', len(blds), 'bangunan', sum(bool(b[5]) for b in blds), 'berwarna', len(pl), 'usaha', len(trees), 'pohon', flush=True)

if __name__ == '__main__':
    if '--ambil' in sys.argv: ambil(sys.argv[1])
    os.makedirs(ROOT + '/assets/dunia3d', exist_ok=True); B, o = pickle.load(open(sys.argv[1], 'rb')); dem = os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), 'dem.tif'); dem = dem if os.path.exists(dem) else None
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(4) as ex:
        for j in [ex.submit(lokasi, s, o, dem) for s in B if len(sys.argv) < 3 or sys.argv[2] in (s, '--ambil')]: j.result()
