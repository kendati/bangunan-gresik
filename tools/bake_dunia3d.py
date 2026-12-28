"""Menyusun data Dunia 3D (assets/dunia3d/<slug>.json) dari Overture Maps (OpenStreetMap, Google, Microsoft; ODbL).
Pakai: python tools/bake_dunia3d.py <raw.pkl>
raw.pkl dibuat dengan mode --ambil: unduhan segmen jalan, bangunan, lahan, dan tempat di sekitar tiap lokasi.
Butuh: pyarrow shapely numpy pillow. Satuan keluaran desimeter, x ke timur, z ke selatan, titik nol di koordinat lokasi."""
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
    types = {'segment': ('transportation', ['subtype', 'class', 'names', 'road_flags', 'access_restrictions']), 'building': ('buildings', ['height', 'num_floors', 'class', 'names']), 'land_use': ('base', ['class', 'names']), 'land': ('base', ['class', 'names']), 'water': ('base', ['class', 'names']), 'infrastructure': ('base', ['class', 'names']), 'place': ('places', ['names', 'categories', 'confidence'])}
    out = {}
    for t, (th, cols) in types.items():
        d = ds.dataset(f'overturemaps-us-west-2/release/{RILIS}/theme={th}/type={t}', filesystem=s, format='parquet'); f = pc.field
        rows = d.to_table(filter=(f('bbox', 'xmin') < X1) & (f('bbox', 'xmax') > X0) & (f('bbox', 'ymin') < Y1) & (f('bbox', 'ymax') > Y0), columns=['id', 'geometry', 'bbox'] + cols).to_pylist()
        out[t] = {k: [q for q in rows if q['bbox']['xmin'] < v[2] and q['bbox']['xmax'] > v[0] and q['bbox']['ymin'] < v[3] and q['bbox']['ymax'] > v[1]] for k, v in bx.items()}
    pickle.dump((B, out), open(path, 'wb'))

# kelas: [lebar dua arah, lebar satu arah, utama]
KELAS = {'trunk': (13, 7.8, 1), 'primary': (12, 7.6, 1), 'secondary': (9.5, 7.2, 1), 'tertiary': (8, 6.5, 1), 'unclassified': (6, 5, 0), 'residential': (5, 4.4, 0), 'living_street': (4.2, 4, 0), 'service': (5, 4.5, 0), 'motorway': (0, 11, 2)}
URUT = list(KELAS)
# Bagian yang dibentuk khusus di src/world3d/landmarks.js, dijiplak dari foto udara tiap lokasi (meter, sama dengan sumbu keluaran).
# kosong: bangunan dan pohon di dalamnya dihapus. tutup: jalan lama di dalamnya dihapus. jalan: jalan baru. taman, plaza: permukaan tambahan. lantai: jumlah lantai bangunan terdekat.
# Merek asli diganti sebutan umum; nama tempat umum dan usaha setempat tetap.
MEREK = [('(?i)indomaret|alfa(mart|midi)', 'Minimarket'), ('(?i)toyota|honda|suzuki|yamaha|vespa|daihatsu|volks', 'Bengkel Otomotif'), ('(?i)\\bbank\\b|bri\\b|bni|btpn|finance|prudential', 'Kantor Bank'), ('(?i)indosat|telkom|tiki\\b|mr\\. montir|rockkids|erha|natasha|rocket chicken|hisana|bhs|pesonna', 'Toko'), ('(?i)vape|tembakau', 'Toko Kelontong')]
def umum(n): return next((g for p, g in MEREK if re.search(p, n)), n)
UBAH = {
    'alun-alun-menganti': dict(kosong=[[(-46, 3), (18, -20), (28, -20), (37, 9), (0, 9), (-46, 8)]]),
    'sekolah-rakyat': dict(kosong=[[(-202, -42), (-120, -36), (-4, 4), (34, 60), (14, 190), (-4, 238), (-80, 214), (-98, 178), (-246, 142), (-222, 60)]], tutup=1,
        jalan=[[(-1, 2), (-4, 11), (-19, 56), (-42, 130), (-64, 186)], [(-19, 56), (-52, 45), (-88, 33)], [(-71, -16), (-88, 33), (-96, 60), (-104, 108), (-82, 170), (-64, 186)], [(-88, 33), (-120, 47), (-149, 40)], [(-133, -28), (-149, 40), (-162, 80), (-172, 128)], [(-133, -28), (-71, -16), (-30, 0), (-4, 11)]],
        taman=[[(-10, 215), (-75, 205), (-60, 190), (-20, 200)], [(-126, 66), (-64, 100), (-70, 165), (-122, 160)], [(-52, 88), (-30, 95), (-60, 170), (-75, 165)]]),
    'gresik-universal-science': dict(kosong=[[(-52, -57), (52, -52), (46, 65), (-60, 53)]], taman=[[(-50, -55), (50, -50), (44, 62), (-58, 51)]], jalan=[[(-49, -36), (-38, -33), (-26, -44), (-2, -47)]]),
    'giri-kedaton': dict(kosong=[[(-52, -48), (12, -44), (28, -4), (30, 34), (-34, 40), (-56, 10)]], taman=[[(-52, -48), (12, -44), (28, -4), (30, 34), (-34, 40), (-56, 10)]]),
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

def lokasi(slug, o):
    la0, lo0 = B[slug]; mx, mz = 111320 * math.cos(math.radians(la0)), 110574
    xy = lambda lo, la: ((lo - lo0) * mx, (la0 - la) * mz)
    to = lambda g: shapely.transform(g, lambda a: np.column_stack([(a[:, 0] - lo0) * mx, (la0 - a[:, 1]) * mz]))
    ring = Point(0, 0).buffer(R); rnd = random.Random(slug)
    # ---- jalan: potong di titik yang dipakai bersama
    seg, use = [], defaultdict(int)
    for q in o['segment'][slug]:
        k = q['class']; k = {'unknown': 'service'}.get(k, k)
        if q['subtype'] != 'road' or k not in KELAS: continue
        c = list(shapely.from_wkb(q['geometry']).coords); one = 0
        for a in q['access_restrictions'] or []:
            h = (a.get('when') or {}).get('heading')
            if a['access_type'] == 'denied' and h and not (a['when'].get('mode') or a['when'].get('during')): one = 1 if h == 'backward' else -1
        if one < 0: c = c[::-1]
        for f in q['road_flags'] or []:
            if 'is_link' in (f['values'] or []) and k == 'motorway': k = 'motorway'
        c = [(round(a, 7), round(b, 7)) for a, b in c]
        for i, p in enumerate(c): use[p] += 1 + (i in (0, len(c) - 1))
        seg.append((k, one != 0, (q['names'] or {}).get('primary'), c))
    nodes, edges, names = {}, [], []
    def node(p): return nodes.setdefault(p, len(nodes))
    for k, one, nm, c in seg:
        s = 0
        for i in range(1, len(c)):
            if i == len(c) - 1 or use[c[i]] > 1:
                part = [xy(*p) for p in c[s:i + 1]]; l = LineString(part)
                if l.distance(Point(0, 0)) < R - 5 and l.length > .5:
                    if nm and nm not in names: names.append(nm)
                    edges.append(dict(k=k, one=one, n=names.index(nm) if nm else -1, a=node(c[s]), b=node(c[i]), l=l, p=part))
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
    wide = lambda e: KELAS[e['k']][1 if e['one'] else 0]
    drive = [e for e in edges if KELAS[e['k']][2] < 2]
    main = unary_union([e['l'].buffer(wide(e) / 2, quad_segs=3) for e in drive if KELAS[e['k']][2] == 1]).buffer(1.2, quad_segs=2).buffer(-1.2, quad_segs=2).intersection(ring).simplify(.12)
    small = unary_union([e['l'].buffer(wide(e) / 2, quad_segs=2) for e in drive if KELAS[e['k']][2] == 0]).buffer(.8, quad_segs=2).buffer(-.8, quad_segs=2).intersection(ring).simplify(.15)
    road = main.union(small)
    # median sempit di antara dua jalur diisi taman
    gap = main.buffer(4.5, quad_segs=2).buffer(-4.5, quad_segs=2).difference(road.buffer(.05)).buffer(-.35).buffer(.35)
    small = small.difference(main)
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
    lu = {k: unary_union(v).difference(road.buffer(2.2)).difference(solid if k == 'air' else Polygon()).simplify(.6) for k, v in land.items()}
    kerb = main.boundary.difference(small.buffer(.6)).difference(ring.boundary.buffer(1))
    kerb = [flat(l.coords) for l in (kerb.geoms if hasattr(kerb, 'geoms') else [kerb]) if l.length > .6]
    # ---- marka: garis tengah jalan utama, dihentikan di persimpangan
    deg = defaultdict(list)
    for e in drive: deg[e['a']].append(e); deg[e['b']].append(e)
    pos = {v: xy(*k) for k, v in nodes.items()}
    cut = unary_union([Point(pos[n]).buffer(max(wide(e) for e in l) / 2 + 3) for n, l in deg.items() if len(l) > 2 and sum(KELAS[e['k']][2] for e in l) > 2] or [Polygon()])
    marks = []
    for e in drive:
        if KELAS[e['k']][2] != 1: continue
        g = e['l'].difference(cut).intersection(ring)
        for l in (g.geoms if hasattr(g, 'geoms') else [g]):
            if l.length > 3: marks.append(flat(l.simplify(.1).coords))
    # ---- pohon: tepi jalan, taman, dan pekarangan yang kosong
    trees = []; free = unary_union([road.buffer(.9), solid.buffer(.4), lu['air'], lu['lapangan'], void, plaza]); shapely.prepare(free)
    def plant(x, z, s, kind):
        if not free.intersects(Point(x, z)) and x * x + z * z < (R - 20) ** 2: trees.append([dm(x), dm(z), dm(s), kind])
    for e in drive:
        m = KELAS[e['k']][2]; s = rnd.uniform(0, 12)
        while s < e['l'].length:
            a, b = e['l'].interpolate(s), e['l'].interpolate(s + .5); dx, dz = b.x - a.x, b.y - a.y; n = math.hypot(dx, dz) or 1
            for side in (-1, 1):
                if rnd.random() < (.62 if m else .25): o2 = wide(e) / 2 + (1.45 if m else 1.3); plant(a.x - dz / n * o2 * side, a.y + dx / n * o2 * side, rnd.uniform(5, 9.5) if m else rnd.uniform(3, 6.5), 0 if rnd.random() < .84 else 1)
            s += rnd.uniform(11, 19) if m else rnd.uniform(16, 34)
    for p in polys(gap):
        for _ in range(int(p.area / 34)):
            x0, z0, x1, z1 = p.bounds; q = Point(rnd.uniform(x0, x1), rnd.uniform(z0, z1))
            if p.contains(q): trees.append([dm(q.x), dm(q.y), dm(rnd.uniform(4, 7)), 1 if rnd.random() < .4 else 0])
    farm = lu['sawah']; shapely.prepare(farm); park = lu['taman']; shapely.prepare(park)
    for _ in range(2600):
        a, r = rnd.uniform(0, 2 * math.pi), R * math.sqrt(rnd.random()); x, z = r * math.cos(a), r * math.sin(a); q = Point(x, z)
        if farm.intersects(q) and rnd.random() > .05: continue
        if park.intersects(q) or rnd.random() < .3: plant(x, z, rnd.uniform(4, 9), 0 if rnd.random() < .8 else 1)
    out = dict(r=R, nama=names, kelas=URUT, simpul=[v for i in range(len(nodes)) for v in map(dm, pos[i])],
               jalan=[[URUT.index(e['k']), int(e['one']), dm(wide(e)), e['n'], e['a'], e['b'], flat(e['l'].simplify(.08).coords)] for e in edges],
               aspal=rings(main), gang=rings(small), trotoar=rings(walk.simplify(.12)), median=rings(gap), plaza=rings(plaza), **{k: rings(v) for k, v in lu.items()}, marka=marks, kanstin=kerb, bangunan=blds, usaha=[[i, umum(n)] for i, n in pl], pohon=trees)
    f = f'{ROOT}/assets/dunia3d/{slug}.json'; json.dump(out, open(f, 'w'), separators=(',', ':'), ensure_ascii=False)
    print(slug, os.path.getsize(f) // 1024, 'KB', len(edges), 'jalan', len(blds), 'bangunan', sum(bool(b[5]) for b in blds), 'berwarna', len(pl), 'usaha', len(trees), 'pohon', flush=True)

if __name__ == '__main__':
    if '--ambil' in sys.argv: ambil(sys.argv[1])
    os.makedirs(ROOT + '/assets/dunia3d', exist_ok=True); B, o = pickle.load(open(sys.argv[1], 'rb'))
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(4) as ex:
        for j in [ex.submit(lokasi, s, o) for s in B if len(sys.argv) < 3 or sys.argv[2] in (s, '--ambil')]: j.result()
