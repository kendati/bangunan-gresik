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
    'alun-alun-menganti': dict(asli=1, kosong=[[(-60, 6), (-20, -8), (8, -14), (28, -20), (37, -6), (37, 13), (0, 13), (-60, 12)]], lebar={'secondary': 7.6, 'tertiary': 6.5}, geser=[((-44, 11.7), (0, 5.2), 26), ((-14, 12.3), (0, 5.3), 26), ((14, 12.6), (0, 5.2), 24), ((38, 13), (1, 4), 14), ((40, 0), (2.4, 0), 12)],
        tanah=[[(-60, 7.5), (-44, 3), (-20, -5), (6, -11), (26, -18), (35, -14), (38, 0), (38, 14), (-60, 14)]], ubin=[[1.7, (-22.5, 1.6), (-33.5, 4.7), (-45, 8), (-55, 10.2)]]),
    'sekolah-rakyat': dict(kosong=[[(-202, -42), (-120, -36), (-4, 4), (34, 60), (14, 190), (-4, 238), (-80, 214), (-98, 178), (-246, 142), (-222, 60)]], tutup=1,
        jalan=[[(-1, 2), (-4, 11), (-19, 56), (-42, 130), (-64, 186)], [(-19, 56), (-52, 45), (-88, 33)], [(-71, -16), (-88, 33), (-96, 60), (-104, 108), (-82, 170), (-64, 186)], [(-88, 33), (-120, 47), (-149, 40)], [(-133, -28), (-149, 40), (-162, 80), (-172, 128)], [(-133, -28), (-71, -16), (-30, 0), (-4, 11)]],
        taman=[[(-10, 215), (-75, 205), (-60, 190), (-20, 200)], [(-126, 66), (-64, 100), (-70, 165), (-122, 160)], [(-52, 88), (-30, 95), (-60, 170), (-75, 165)]]),
    'gresik-universal-science': dict(kosong=[[(-52, -57), (52, -52), (46, 65), (-60, 53)]], taman=[[(-50, -55), (50, -50), (44, 62), (-58, 51)]], jalan=[[(-49, -36), (-38, -33), (-26, -44), (-2, -47)]]),
    'giri-kedaton': dict(asli=1, ganti={'w655636557': 'pedestrian'}, kosong=[[(-52, -48), (12, -44), (28, -4), (30, 34), (-34, 40), (-56, 10)]], taman=[[(-52, -48), (12, -44), (28, -4), (30, 34), (-34, 40), (-56, 10)]]),
    'kantor-dckpkp': dict(kosong=[[(40, -9), (66, -5), (58, 22), (38, 14)], [(-34, -16), (18, -18), (20, 14), (-34, 14)], [(25, -13), (39, -13), (39, -1), (25, -1)]], plaza=[[(-34, -15), (40, -20), (44, 14), (-34, 16)]]),
    'mini-soccer': dict(kosong=[[(-37, 4), (30, -5), (37, 42), (-30, 51)]], plaza=[[(-37, 4), (30, -5), (37, 42), (-30, 51)]], lantai=[(55, 122, 19), (0, 128, 21), (-30, 100, 4)]),
    'puskesmas-industri': dict(kosong=[[(-17, -5), (4, 13), (12, 3), (-8, -13)]]),
    'gelora-joko-samudro': dict(kosong=[[(-124, -40), (-70, -130), (0, -125), (70, -70), (95, 0), (60, 80), (0, 105), (-70, 70), (-115, 50)]], plaza=[[(-150, -84), (-112, -96), (-104, -40), (-128, -30)]]),
    'pudak-galeri': dict(kosong=[[(-8, -10), (13, -11), (14, 11), (-7, 12)]]),
    'alun-alun-gresik': dict(kosong=[[(-58, -58), (66, -46), (64, 58), (-70, 34)]], taman=[[(-55, -55), (64, -44), (62, 55), (-68, 32)]], plaza=[[(-6, -51), (6, -50), (4, 46), (-8, 44)], [(-62, -8), (62, 4), (61, 14), (-64, 2)], [(-20, -20), (18, -18), (20, 20), (-22, 18)]]),
    'pendopo-rumah-dinas-bupati': dict(kosong=[[(-12, -12), (13, -11), (12, 11), (-11, 11)]], plaza=[[(-24, -20), (28, -12), (27, 10), (-26, 9)]]),
    'gedung-nasional-indonesia': dict(kosong=[[(-28, -12), (22, -9), (21, 8), (-28, 4)]], plaza=[[(-28, 4), (22, 8), (20, 14), (-28, 11)]]),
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
        if r > s['altitude_m'] * 5: return None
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
        if k not in ('residential', 'living_street', 'service', 'unclassified'): continue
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
    L['terbuka'] += [Polygon(p) for p in ub.get('tanah', [])]; out, sisa = {}, unary_union([jalan.buffer(.15), solid.buffer(.6), lu['air'], lu['lapangan']])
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
            for p, q in zip(ln, ln[1:]): (a, pa), (b, pb) = titik(p), titik(q); edges.append(dict(k='service', one=False, n=-1, a=a, b=b, l=LineString([pa, pb]), p=[pa, pb]))
    catatan = []; pindah = {}
    # Garis jalan yang meleset dari foto digeser ke tempatnya di foto (dx, dz di dalam radius, memudar ke tepi).
    def sesuai(x, z):
        g = [(max(0, 1 - ((x - a) ** 2 + (z - c) ** 2) / r ** 2) ** 2 * 1.8, v) for (a, c), v, r in ub.get('geser', [])]; m = max(1, sum(t for t, _ in g)); x, z = x + sum(t * v[0] for t, v in g) / m, z + sum(t * v[1] for t, v in g) / m
        return x, z
    if ub.get('geser'):
        for e in edges: e['l'] = LineString([sesuai(*p) for p in (e['l'].segmentize(5) if e['l'].distance(Point(0, 0)) < 90 else e['l']).coords])
    if asli: edges = [e for e in edges if e['k'] not in KAKI or e['l'].intersection(void).length < e['l'].length * .6]  # di dalam tapak bangunan khas, tangga dan undakannya sudah dibentuk di landmarks.js
    if asli: lebar_asli(slug, o, edges, to, ub, catatan)
    wide = lambda e: e.get('w') or KELAS[e['k']][1 if e['one'] else 0]
    drive = [e for e in edges if e['k'] in KELAS and KELAS[e['k']][2] < 2 ]; kaki = [e for e in edges if e['k'] in KAKI]
    main = unary_union([e['l'].buffer(wide(e) / 2, quad_segs=3) for e in drive if KELAS[e['k']][2] == 1]).buffer(1.2, quad_segs=2).buffer(-1.2, quad_segs=2).intersection(ring).simplify(.12)
    small = unary_union([e['l'].buffer(wide(e) / 2, quad_segs=2) for e in drive if KELAS[e['k']][2] == 0]).buffer(.8, quad_segs=2).buffer(-.8, quad_segs=2).intersection(ring).simplify(.15)
    road = main.union(small)
    # median sempit di antara dua jalur diisi taman
    gap = Polygon() if asli else main.buffer(4.5, quad_segs=2).buffer(-4.5, quad_segs=2).difference(road.buffer(.05)).buffer(-.35).buffer(.35)
    small = small.difference(main)
    # ---- jalan yang bukan jalan mobil: gang, jalan kebun, setapak, tangga
    jalur = {j: unary_union([e['l'].buffer(wide(e) / 2, quad_segs=2, cap_style='round' if j != 'tangga' else 'flat') for e in kaki if jenis(e) == j] or [Polygon()]).intersection(ring).simplify(.08) for j in ('gang', 'kebun', 'setapak', 'ubinkaki', 'tangga')}
    jalur['tangga'] = jalur['tangga'].difference(road); sudah = road.union(jalur['tangga'])
    for j in ('gang', 'ubinkaki', 'kebun', 'setapak'): jalur[j] = jalur[j].difference(sudah); sudah = sudah.union(jalur[j].buffer(.01))
    road0 = road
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
    land['taman'] += [Polygon(p) for p in ub.get('taman', [])]; plaza = unary_union([Polygon(p) for p in ub.get('plaza', [])] or [Polygon()]).difference(road.buffer(.1))
    solid = unary_union(keep).buffer(.5) if keep else Polygon(); walk = main.buffer(2, quad_segs=2).difference(road).difference(solid).intersection(ring)
    if asli: walk = Polygon()
    lu = {k: unary_union(v).difference(road.buffer(2.2)).difference(solid if k == 'air' else Polygon()).simplify(.6) for k, v in land.items()}
    kerb = main.boundary.difference(small.buffer(.6)).difference(ring.boundary.buffer(1))
    if asli: kerb = LineString()
    kerb = [flat(l.coords) for l in (kerb.geoms if hasattr(kerb, 'geoms') else [kerb]) if l.length > .6]
    # ---- marka: garis tengah jalan utama, dihentikan di persimpangan
    deg = defaultdict(list)
    for e in drive: deg[e['a']].append(e); deg[e['b']].append(e)
    pos = {v: xy(*k) for k, v in nodes.items()}
    cut = unary_union([Point(pos[n]).buffer(max(wide(e) for e in l) / 2 + 3) for n, l in deg.items() if len(l) > 2 and sum(KELAS[e['k']][2] for e in l) > 2] or [Polygon()])
    marks = []
    for e in drive:
        if KELAS[e['k']][2] != 1 or asli: continue
        g = e['l'].difference(cut).intersection(ring)
        for l in (g.geoms if hasattr(g, 'geoms') else [g]):
            if l.length > 3: marks.append(flat(l.simplify(.1).coords))
    lahan = lahan_asli(slug, o, to, ring, sudah, solid, lu, ub) if asli else {}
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
               aspal=rings(main), gang=rings(small), trotoar=rings(walk.simplify(.12)), median=rings(gap), plaza=rings(plaza), **{k: rings(v) for k, v in lu.items()}, marka=marks, kanstin=kerb, bangunan=blds, usaha=[[i, umum(n)] for i, n in pl], pohon=trees)
    if asli:
        out.update(asli=1, sawah=rings(lahan['sawah']), kebun=rings(lahan['kebun']), hutan=rings(lahan['hutan']), semak=rings(lahan['semak']), terbuka=rings(lahan['terbuka']), jalur={k: rings(v) for k, v in jalur.items()},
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
