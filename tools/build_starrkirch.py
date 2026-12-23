#!/usr/bin/env python3
"""Erzeugt die Weltdaten fuer starrkirch/ aus offenen Geodaten.

  swisstopo: swissALTI3D (Gelaende), swissSURFACE3D (Oberflaeche -> Baeume),
             SWISSIMAGE (Luftbild), swissBUILDINGS3D 3.0 (Gebaeude mit Dachform)
  OpenStreetMap / Overture Maps (ODbL): Strassen, Namen, Gewaesser, Strassenmoebel

Aufruf: build_starrkirch.py <arbeitsordner> <assets-ordner>
Koordinaten: x = LV95-Ost - 2636000, z = 1245350 - LV95-Nord, y = m ue. M. - 370
"""
import gzip, json, sys
from collections import defaultdict
import numpy as np, rasterio, shapely, shapely.ops, shapely.wkb
import pyarrow.parquet as pq
from pyproj import Transformer
from rasterio import features
from rasterio.enums import Resampling
from scipy import ndimage as ndi
from PIL import Image
import glob, os
work, out = sys.argv[1:3]
geo = work + '/geo'
W, H, E0, N1, BASE, T = 1536, 3072, 2636000, 1245350, 370, 256
rng = np.random.default_rng(4656)

def put(name, *arrs):
    b = gzip.compress(b''.join(a.tobytes() for a in arrs), 9, mtime=0)
    open(f'{out}/{name}.bin', 'wb').write(b); print(name, round(len(b) / 1e6, 2), 'MB')

def raster(prefix, S):
    """Hoehenraster im S-Meter-Gitter (Zellmitten)."""
    o = np.full((H // S + 1, W // S + 1), np.nan, 'f4'); k = 1000 // S
    for f in glob.glob(f'{geo}/{prefix}_*.tif'):
        with rasterio.open(f) as d:
            a = d.read(1, out_shape=(1000, 1000), resampling=Resampling.average)
            e, n = round(d.bounds.left) - E0, N1 - round(d.bounds.top)
        for z in range(max(0, n), min(H + 1, n + 1000)):
            if z % S: continue
            xs = np.arange(max(0, e), min(W + 1, e + 1000)); xs = xs[xs % S == 0]
            o[z // S, xs // S] = a[z - n, xs - e]
    return o
dtm1, dsm1 = raster('swissalti3d', 1), raster('swisssurface3d-raster', 1)
assert not np.isnan(dtm1).any()
# ---------- Gelaende: 2-m-Gitter, cm-genau, delta-kodiert ----------
sm = ndi.gaussian_filter(dtm1, 0.7)
t2 = np.rint((sm[::2, ::2] - BASE) * 100).astype('i4')
d = np.diff(np.c_[np.zeros(len(t2), 'i4'), t2], axis=1); d[1:, 0] = np.diff(t2[:, 0])
put('terrain', d.astype('i2'))
gz = lambda x, z: float(ndi.map_coordinates(sm, [[z], [x]], order=1, mode='nearest')[0]) - BASE
G = lambda P: ndi.map_coordinates(sm, [P[:, 1], P[:, 0]], order=1, mode='nearest') - BASE
far = np.load(work + '/far.npy')
put('far', np.rint(far * 10).astype('u2'))

TR = Transformer.from_crs(4326, 2056, always_xy=True)
def to_xy(g):
    def f(a):
        e, n = TR.transform(a[:, 0], a[:, 1]); return np.c_[np.asarray(e) - E0, N1 - np.asarray(n)]
    return shapely.transform(g, f)
def load(ty):
    box = shapely.box(0, 0, W, H); r2 = []
    for r in pq.read_table(f'{geo}/{ty}.parquet').to_pylist():
        r['g'] = to_xy(shapely.wkb.loads(r['geometry']))
        if r['g'].intersects(box): r2.append(r)
    return r2
def burn(gs):
    gs = [g for g in gs if not g.is_empty]
    return features.rasterize([(g, 1) for g in gs], out_shape=(H, W), dtype='uint8') > 0 if gs else np.zeros((H, W), bool)
name = lambda r: (r.get('names') or {}).get('primary')
muni = to_xy(shapely.wkb.loads(open(f'{geo}/muni.wkb', 'rb').read()))
muni = max(getattr(muni, 'geoms', [muni]), key=lambda g: g.area)

# ---------- Strassen ----------
WID = dict(primary=9, secondary=7.5, tertiary=7, unclassified=5.5, residential=5.5, living_street=5,
           service=4, track=3, footway=2, path=1.4, steps=2, cycleway=2.5, pedestrian=4)
has = lambda r, k: any(k in (f['values'] or []) for f in (r.get('road_flags') or []) + (r.get('rail_flags') or []))
seg = [r for r in load('segment') if not has(r, 'is_tunnel')]
roads = [r for r in seg if r['subtype'] == 'road']
hard = burn([r['g'].buffer(WID.get(r['class'], 3) / 2) for r in roads if r['class'] not in ('track', 'path')])
soft = burn([r['g'].buffer(WID.get(r['class'], 3) / 2) for r in roads if r['class'] in ('track', 'path')])
rail = burn([r['g'].buffer(2.2) for r in seg if r['subtype'] == 'rail'])

# ---------- Gebaeude ----------
ROOF, DOORDIST = [], 9.0
tris, info = [], []
for t in ('42', '44'):
    b = np.load(f'{geo}/b{t}.npz'); o = 0
    for nt, nr, art in zip(b['nt'], b['nr'], b['art']):
        info.append((b['tri'][o:o + nt].astype('f8'), int(nr), str(art))); o += nt
droad = ndi.distance_transform_edt(~hard)
P, Nn, A, X = [], [], [], []          # Position, Normale, uv(u,v), Zusatz (laenge, traufe, code, seed)
bmask = np.zeros((H, W), bool); foot = []; doors = 0
osm = load('building')
tree = shapely.STRtree([r['g'] for r in osm])
for bi, (tri, nr, art) in enumerate(info):
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); L = np.linalg.norm(n, axis=1)
    ok = L > 1e-4; isroof = np.arange(len(tri)) < nr
    tri, n, isroof = tri[ok], (n[ok] / L[ok, None]), isroof[ok]
    if not len(tri): continue
    n = np.where((isroof & (n[:, 1] < 0))[:, None], -n, n)
    rf = tri[isroof]
    if len(rf):
        polys = [shapely.Polygon(q[:, [0, 2]]) for q in rf]
        fp = shapely.union_all([p.buffer(0.02) for p in polys if p.area > 1e-3])
    else: fp = shapely.Point(tri.reshape(-1, 3)[:, [0, 2]].mean(0)).buffer(1)
    foot.append(fp); area = fp.area
    walls = np.nonzero(~isroof)[0]
    corners = tri[~isroof].reshape(-1, 3) if len(walls) else tri.reshape(-1, 3)
    gc = G(corners[:, [0, 2]]); base = float(np.percentile(gc, 25))
    height = tri[..., 1].max() - base
    seed = rng.integers(0, 256)
    # Farbklasse der Fassade
    kind = {'Kapelle': 4, 'Sakrales Gebaeude': 4, 'Mauer gross': 5, 'Lagertank': 5, 'Hochkamin': 5}.get(art, 0)
    cen = fp.centroid
    if np.hypot(cen.x - 315, cen.y - 2565) < 45 or np.hypot(cen.x - 310, cen.y - 2746) < 40: kind = 5
    if kind == 0:
        if area < 50 and height < 5.5: kind = 1        # Garage / Schopf
        elif area > 900 and height < 14: kind = 2      # Gewerbe / Halle
        elif area > 260 and height > 8: kind = 3       # Mehrfamilienhaus
    # Waende nach Ebene gruppieren
    # (relativ zur Hausmitte, sonst verschiebt schon 0.1 Grad Abweichung die Ebene um Meter)
    grp, planes = defaultdict(list), []; mid0 = np.array([fp.centroid.x, 0, fp.centroid.y])
    ar = np.linalg.norm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]), axis=1)
    for i in sorted(walls, key=lambda k: -ar[k]):
        c = tri[i].mean(0) - mid0
        for g, (gn, gq) in enumerate(planes):
            if gn @ n[i] > .996 and abs(gn @ c - gq) < .22: break
        else: g = len(planes); planes.append((n[i], n[i] @ c))
        grp[g].append(i)
    glist = []
    for idx in grp.values():
        nn = n[idx].sum(0); nn[1] = 0
        if np.hypot(nn[0], nn[2]) < 1e-6: continue
        nn /= np.linalg.norm(nn); ux = np.array([-nn[2], 0, nn[0]])
        # zusammenhaengende Abschnitte entlang u
        U = tri[idx] @ ux; lo, hi = U.min(1), U.max(1); od = np.argsort(lo); cur, end = [], -1e9
        for k in od:
            if lo[k] > end + 0.05 and cur: glist.append((cur, nn, ux)); cur = []; end = -1e9
            cur.append(idx[k]); end = max(end, hi[k])
        if cur: glist.append((cur, nn, ux))
    best, bd = -1, 1e9
    geom = []
    for gi, (idx, nn, ux) in enumerate(glist):
        q = tri[idx].reshape(-1, 3); U = q @ ux; u0, u1 = U.min(), U.max(); L_ = u1 - u0
        m = q[(U < u0 + .15) | (U > u1 - .15)]
        eave = min(q[U < u0 + .15][:, 1].max(), q[U > u1 - .15][:, 1].max()) - base
        eave = max(eave, .82 * ar[idx].sum() / 2 / max(L_, .1) + min(q[:, 1].min() - base, 0))   # niedrige Randstuecke sollen nicht die Fenster kosten
        mid = q[:, [0, 2]].mean(0) + nn[[0, 2]] * 1.0
        x, z = int(np.clip(mid[0], 0, W - 1)), int(np.clip(mid[1], 0, H - 1))
        inside = fp.buffer(-0.3).contains(shapely.Point(mid))
        geom.append((u0, L_, eave, q[:, 1].max() - base))
        g0 = gz(*mid)
        if L_ > 2.6 and not inside and abs(g0 - base) < 0.9 and eave > 2.3 and droad[z, x] < bd: best, bd = gi, droad[z, x]
    for i in np.nonzero(isroof)[0]:
        P.append(tri[i]); Nn.append(np.repeat(n[i][None], 3, 0)); A.append(np.zeros((3, 2))); X.append([[0, 0, 100 + kind, seed]] * 3)
    for gi, (idx, nn, ux) in enumerate(glist):
        u0, L_, eave, top = geom[gi]; door = gi == best; doors += door
        for i in idx:
            q = tri[i]; P.append(q); Nn.append(np.repeat(nn[None], 3, 0))
            A.append(np.c_[q @ ux - u0, q[:, 1] - base]); X.append([[L_, eave if L_ > .8 else 0, kind + 10 * door, seed]] * 3)
bmask = burn([f.buffer(0.4) for f in foot])
P, Nn, A, X = (np.concatenate([np.asarray(v, 'f4').reshape(3, -1) for v in q]) for q in (P, Nn, A, X))
cx, cz = np.clip(P[::3, 0] // T, 0, 5), np.clip(P[::3, 2] // T, 0, 11)
# Dachdreiecke nach Schwerpunkt einer Luftbildkachel zuordnen (Kacheln haben 16 m Rand)
c = P.reshape(-1, 3, 3).mean(1); tid = (np.clip(c[:, 2] // T, 0, 11) * 6 + np.clip(c[:, 0] // T, 0, 5)).astype('i4')
order = np.argsort(tid * 2 + (X[::3, 2] < 100), kind='stable'); o3 = (order[:, None] * 3 + np.arange(3)).ravel()
P, Nn, A, X = P[o3], Nn[o3], A[o3], X[o3]
key = (tid * 2 + (X[::3, 2] < 100)[np.argsort(order)])[order]
ranges = [[int(np.searchsorted(key, k)), int(np.searchsorted(key, k + 1))] for k in range(144)]
put('buildings', P.astype('f4'), np.rint(Nn * 127).astype('i1'), np.rint(np.c_[A, X[:, :2]] * 100).clip(-32768, 32767).astype('i2'), X[:, 2:].astype('u1'))

# ---------- Baeume aus dem Laserscan ----------
img = np.zeros((H, W, 3), 'f4')
for i in range(6):
    for j in range(12):
        a = np.asarray(Image.open(f'{out}/ortho/l_{i}_{j}.webp').convert('RGB'))[32:544, 32:544]
        img[j * T:(j + 1) * T, i * T:(i + 1) * T] = a.reshape(T, 2, T, 2, 3).mean((1, 3))
nd = np.nan_to_num(dsm1 - dtm1)[:H, :W]
land = load('land'); forest = burn([r['g'] for r in land if r['class'] in ('forest', 'wood')])
gcol = ndi.uniform_filter(img, (3, 3, 1)); green = (gcol[..., 1] > gcol[..., 0] - 1) & (gcol[..., 1] > gcol[..., 2] + 3)
br = burn([r['g'].buffer(5) for r in seg if has(r, 'is_bridge')])
free = ~bmask & ~br & ~rail & (forest | green) & (nd < 48)
med = ndi.median_filter(nd, 3); hv = np.where(free & (med > 2.2), np.minimum(nd, med + 2), 0)
s1 = ndi.gaussian_filter(hv, 1.0) + rng.random((H, W)) * 1e-3
pk = (s1 >= ndi.maximum_filter(s1, size=5)) & (hv > 2.6)
big = s1 >= ndi.maximum_filter(s1, size=7)
pk &= big | (hv < 14)
pk &= ~hard | (hv > 6)
zz, xx = np.nonzero(pk); hh = hv[zz, xx]
# Mindestabstand abhaengig von der Hoehe
od = np.argsort(-hh); grid = {}; keep = []
for k in od:
    x, z, h = xx[k], zz[k], hh[k]; r = min(5.5, 1.2 + h * 0.16) if forest[z, x] else min(5, 1 + h * 0.2); gx, gz_ = x // 6, z // 6
    if any((x - a) ** 2 + (z - b_) ** 2 < r * r for i in (-1, 0, 1) for j in (-1, 0, 1) for a, b_ in grid.get((gx + i, gz_ + j), ())): continue
    grid.setdefault((gx, gz_), []).append((x, z)); keep.append(k)
keep = np.array(keep); xx, zz, hh = xx[keep], zz[keep], hh[keep]
# Stamm nie auf die Fahrbahn
mv = hard[zz, xx] | soft[zz, xx]
idx = ndi.distance_transform_edt(hard | soft | bmask, return_distances=False, return_indices=True)
zz, xx = np.where(mv, idx[0][zz, xx], zz), np.where(mv, idx[1][zz, xx], xx)
col = gcol[zz, xx]; lum = col.mean(1)
conif = forest[zz, xx] & (lum < 58) & (hh > 9)
jit = rng.random((len(xx), 2)) * .8 + .1
tx, tz = xx + jit[:, 0], zz + jit[:, 1]
ty = G(np.c_[tx, tz])
kind = np.where(conif, 1, 0); kind[(hh < 5) & ~conif] = 2
spec = np.c_[np.rint(tx * 20), np.rint(tz * 20), np.rint(ty * 50), np.rint(hh * 100)].astype('u2')
print('Baeume', len(tx), 'Nadel', int(conif.sum()), 'klein', int((kind == 2).sum()))
# Hecken: 0.8-2.3 m hoch, gruen
hm = free & ~forest & green & (med > .8) & (med <= 2.4) & ~hard & (ndi.maximum_filter(nd, 3) < 3.2)
hz, hx = np.nonzero(hm); sel = (hz + hx) % 2 == 0; hz, hx = hz[sel], hx[sel]; hh2 = med[hz, hx]
hy = G(np.c_[hx + .5, hz + .5])
hedge = np.c_[np.rint((hx + .5) * 20), np.rint((hz + .5) * 20), np.rint(hy * 50), np.rint(hh2 * 100)].astype('u2'); print('Hecken', len(hx))
allt = np.r_[spec, hedge]; k2 = np.r_[kind, np.full(len(hx), 3)].astype('u1'); c2 = np.r_[col, gcol[hz, hx]].clip(0, 255).astype('u1')
put('trees', allt, c2, k2)

# ---------- Bodenmaske: R Wald/Laubboden, G Asphalt, B Schotter/Gleis ----------
crown = ndi.gaussian_filter((hv > 3).astype('f4'), 1.2)
mR = np.maximum(ndi.gaussian_filter(forest.astype('f4'), 2) * (crown > .15), crown)
mR[hard | soft] *= .25
mk = np.stack([mR, ndi.gaussian_filter(hard.astype('f4'), .7), ndi.gaussian_filter((soft | rail).astype('f4'), .7)], -1)
Image.fromarray((mk.clip(0, 1) * 255).astype('u1')).save(f'{out}/mask.png', optimize=True)

# ---------- Wasser ----------
wat = load('water'); water = []
for r in wat:
    g = r['g']
    if r['class'] == 'stream' and not g.geom_type.endswith('Polygon'): g = g.buffer(0.7); st = 1
    elif g.geom_type.endswith('Polygon'): st = 2 if r['class'] == 'swimming_pool' else 0
    else: continue
    g = g.intersection(shapely.box(0, 0, W, H)).simplify(.3)
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type != 'Polygon' or p.area < 3: continue
        q = shapely.segmentize(p, 4) if st == 1 else p
        if st == 1: tr_ = [t for t in shapely.delaunay_triangles(q).geoms if q.contains(t.centroid)]
        else: tr_ = list(shapely.constrained_delaunay_triangles(q).geoms)
        V = np.array([np.array(t.exterior.coords)[:3] for t in tr_]).reshape(-1, 2)
        if not len(V): continue
        y = G(V) + .06 if st == 1 else np.full(len(V), np.percentile(G(np.array(p.exterior.coords)), 15) + (.12 if st == 0 else .05))
        water.append(dict(t=st, v=np.c_[V[:, 0], y, V[:, 1]].round(2).ravel().tolist()))

# ---------- Strassenmoebel ----------
lamps = []
for r in roads:
    if r['class'] not in ('primary', 'secondary', 'residential'): continue
    L = r['g'].length
    for s in np.arange(12, L, 34):
        p, q = r['g'].interpolate(s), r['g'].interpolate(min(L, s + 1)); dx, dz = q.x - p.x, q.y - p.y; n_ = np.hypot(dx, dz) or 1
        o = WID[r['class']] / 2 + (1.9 if r['class'] != 'residential' else .5); x, z = p.x - dz / n_ * o, p.y + dx / n_ * o
        if not (1 < x < W - 1 and 1 < z < H - 1) or bmask[int(z), int(x)] or droad[int(z), int(x)] > 4 or any((x - a[0]) ** 2 + (z - a[2]) ** 2 < 500 for a in lamps): continue
        lamps.append([round(x, 2), round(gz(x, z), 2), round(z, 2), round(float(np.arctan2(p.y - z, p.x - x)), 2)])
inf = defaultdict(list)
for r in load('infrastructure'):
    if r['class'] in ('bench', 'bus_stop', 'fire_hydrant', 'power_tower', 'waste_basket', 'post_box'):
        c_ = r['g'].centroid
        if not (0 < c_.x < W and 0 < c_.y < H): continue
        near = min(roads, key=lambda q: q['g'].distance(c_))['g']; q = near.interpolate(near.project(c_))
        inf[r['class']].append([round(c_.x, 2), round(gz(c_.x, c_.y), 2), round(c_.y, 2), round(float(np.arctan2(q.y - c_.y, q.x - c_.x)), 2), name(r) or ''])
streets, signs, paths = {}, [], []
for r in roads:
    if name(r):
        for ln in getattr(r['g'].simplify(1), 'geoms', [r['g'].simplify(1)]): streets.setdefault(name(r), []).append([round(v, 1) for p in ln.coords for v in p])
for n_, ls in streets.items():
    l = max(ls, key=len)
    for a, b in ((0, 1), (-1, -2)):
        q = np.array(l).reshape(-1, 2); p, q2 = q[a], q[b]; dv = (q2 - p) / (np.linalg.norm(q2 - p) or 1)
        x, z = p + dv * min(7, np.linalg.norm(q2 - p) / 2) + np.array([-dv[1], dv[0]]) * 4
        if 2 < x < W - 2 and 2 < z < H - 2 and not bmask[int(z), int(x)] and not hard[int(z), int(x)]: signs.append([round(x, 2), round(gz(x, z), 2), round(z, 2), round(float(np.arctan2(dv[1], dv[0])), 2), n_])
hi = []
fb = np.array([[f.centroid.x, f.centroid.y] for f in foot])
for i in range(6):
    for j in range(12):
        sq = shapely.box(i * T, j * T, i * T + T, j * T + T)
        k = ((fb[:, 0] // T == i) & (fb[:, 1] // T == j)).sum()
        if muni.buffer(60).intersection(sq).area > 4000 or k >= 60: hi.append([i, j])
json.dump(hi, open(work + '/hi.json', 'w'))
border = [round(v) for p in muni.simplify(3).exterior.coords for v in p]
json.dump(dict(w=W, h=H, base=BASE, tile=T, margin=16, hi=hi, nb=int(len(P)), nt=len(allt), ranges=ranges, water=water, lamps=lamps, furniture=inf, streets=streets, signs=signs, border=border),
          open(f'{out}/world.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('Gebaeude', len(info), 'Dreiecke', len(P) // 3, 'Tueren', doors, 'Laternen', len(lamps), 'Schilder', len(signs), {k: len(v) for k, v in inf.items()}, 'hi', len(hi), 'Wasser', len(water))
