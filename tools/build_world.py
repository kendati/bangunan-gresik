"""Buat data dunia (bangunan dan jalan asli) di assets/dunia dari Overture Maps, yang memuat data OpenStreetMap.

Pakai: python tools/build_world.py [rilis]        contoh rilis: 2026-12-16.0
Butuh: pyarrow, shapely. Jalankan lagi setelah menambah lokasi baru di seed.json.
Berkas dibagi per petak CELL derajat; koordinat titik dalam desimeter dari sudut barat daya petak.
"""
import json, math, os, sys
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import pyarrow as pa
import pyarrow.fs as fs
import pyarrow.parquet as pq
from shapely import wkb

REL = sys.argv[1] if len(sys.argv) > 1 else '2026-12-16.0'
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CELL, RADIUS = .004, .0042  # derajat; radius sekitar 460 m di sekeliling tiap lokasi
MX, MY = 111320 * math.cos(math.radians(-7.17)), 110574  # sama dengan src/world/geo.js
WIDTH = dict(motorway=14, trunk=12, primary=10, secondary=8, tertiary=7, residential=5, unclassified=5, living_street=4, service=3.5, track=3, footway=1.6, path=1.4, pedestrian=4, steps=1.6, cycleway=2)

seed = json.load(open(f'{ROOT}/assets/data/seed.json', encoding='utf-8'))
at = [(x['longitude'], x['latitude']) for x in seed['buildings'] + seed['scenes'] if x.get('latitude') is not None]
boxes = [(x - RADIUS, y - RADIUS, x + RADIUS, y + RADIUS) for x, y in at]
hit = lambda b: any(b[0] <= x[2] and b[2] >= x[0] and b[1] <= x[3] and b[3] >= x[1] for x in boxes)
s3 = fs.S3FileSystem(anonymous=True, region='us-west-2')


def read(kind, cols):
    def job(path):
        f = pq.ParquetFile(s3.open_input_file(path))
        m, out = f.metadata, []
        ix = {m.schema.column(i).path: i for i in range(m.num_columns)}
        for g in range(m.num_row_groups):
            st = lambda c: m.row_group(g).column(ix['bbox.' + c]).statistics
            if hit((st('xmin').min, st('ymin').min, st('xmax').max, st('ymax').max)):
                t = f.read_row_group(g, columns=cols + ['bbox'])
                out.append(t.filter(pa.array([hit((b['xmin'], b['ymin'], b['xmax'], b['ymax'])) for b in t['bbox'].to_pylist()])))
        return out
    files = [x.path for x in s3.get_file_info(fs.FileSelector(f'overturemaps-us-west-2/release/{REL}/{kind}')) if x.path.endswith('.parquet')]
    with ThreadPoolExecutor(32) as p:
        return [r for ts in p.map(job, files) for t in ts for r in t.to_pylist()]


def pack(pts, ox, oy):
    out = []
    for x, y in pts:
        p = [round((x - ox) * MX * 10), round((y - oy) * MY * 10)]
        if out[-2:] != p:
            out += p
    return out


cells = defaultdict(lambda: {'b': [], 'r': []})
key = lambda x, y: (math.floor(x / CELL), math.floor(y / CELL))
for r in read('theme=buildings/type=building', ['geometry', 'height', 'num_floors']):
    g = wkb.loads(r['geometry'])
    for p in getattr(g, 'geoms', [g]):
        p = p.simplify(3e-6)
        k = key(p.centroid.x, p.centroid.y)
        h = r['height'] or (r['num_floors'] or 0) * 3.4
        cells[k]['b'].append([round(h * 10)] + pack(list(p.exterior.coords)[:-1], k[0] * CELL, k[1] * CELL))
for r in read('theme=transportation/type=segment', ['geometry', 'subtype', 'class']):
    if r['subtype'] == 'road':
        g = wkb.loads(r['geometry']).simplify(3e-6)
        c = g.interpolate(.5, normalized=True)
        k = key(c.x, c.y)
        cells[k]['r'].append([round(WIDTH.get(r['class'], 4) * 10)] + pack(g.coords, k[0] * CELL, k[1] * CELL))

out = f'{ROOT}/assets/dunia'
os.makedirs(out, exist_ok=True)
for f in os.listdir(out):
    if f != 'foto.json':
        os.remove(f'{out}/{f}')
for (x, y), c in cells.items():
    json.dump(c, open(f'{out}/{x}_{y}.json', 'w'), separators=(',', ':'))
json.dump({'sumber': f'Overture Maps {REL}, (c) kontributor OpenStreetMap, ODbL', 'cells': sorted(f'{x}_{y}' for x, y in cells)}, open(f'{out}/index.json', 'w'), separators=(',', ':'))
print(len(cells), 'petak', sum(len(c['b']) for c in cells.values()), 'bangunan', sum(len(c['r']) for c in cells.values()), 'jalan')
