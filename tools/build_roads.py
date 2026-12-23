#!/usr/bin/env python3
"""Zweiter Schritt nach build_starrkirch.py: Strassenraum in 3D.

Fahrbahn, Randsteine, Trottoirs, Markierungen, Signale, Treppen, Gleise, Leitungen und parkierte Autos.
Quellen: OpenStreetMap (ODbL), Fahrzeuge im SWISSIMAGE (Rechtecke aus detect_cars.py).

Aufruf: build_roads.py <arbeitsordner> <assets-ordner>
Braucht <arbeitsordner>/osm/m*.json (OSM-API 0.6, map.json) und <arbeitsordner>/yolo/cars.json
"""
import glob, gzip, json, sys, os
from collections import defaultdict, Counter
import numpy as np, shapely
from shapely import LineString, Point, Polygon, box
from pyproj import Transformer
from PIL import Image
from scipy import ndimage as ndi
work, out = sys.argv[1:3]
W, H, T = 1536, 3072, 256
wj = json.load(open(out + '/world.json'))
rng = np.random.default_rng(4656)

# ---------- Gelaende genau wie im Browser (2-m-Gitter, gleiche Diagonale) ----------
nx, nz = W // 2 + 1, H // 2 + 1
d = np.frombuffer(gzip.open(out + '/terrain.bin').read(), 'i2').reshape(nz, nx).astype('i4').copy()
d[:, 0] = np.cumsum(d[:, 0]); HT = np.cumsum(d, 1) / 100.
def G(P):
    P = np.asarray(P, 'f8').reshape(-1, 2); x = np.clip(P[:, 0] / 2, 0, nx - 1.0001); z = np.clip(P[:, 1] / 2, 0, nz - 1.0001)
    i, j = x.astype(int), z.astype(int); u, v = x - i, z - j; a, b, c, e = HT[j, i], HT[j, i + 1], HT[j + 1, i], HT[j + 1, i + 1]
    return np.where(u + v <= 1, a + u * (b - a) + v * (c - a), e + (1 - u) * (c - e) + (1 - v) * (b - e))
g1 = lambda x, z: float(G([[x, z]])[0])

# ---------- OSM ----------
TR = Transformer.from_crs(4326, 2056, always_xy=True); N, WY = {}, {}
for f in sorted(glob.glob(work + '/osm/m*.json')):
    for e in json.load(open(f))['elements']:
        if e['type'] == 'node': N[e['id']] = e
        elif e['type'] == 'way': WY[e['id']] = e
ids = list(N); E_, N_ = TR.transform([N[i]['lon'] for i in ids], [N[i]['lat'] for i in ids])
XY = {i: (e - 2636000, 1245350 - n) for i, e, n in zip(ids, E_, N_)}
area = box(0, 0, W, H); inside = lambda p, m=0: m < p[0] < W - m and m < p[1] < H - m
ways = []
for w in WY.values():
    p = [XY[i] for i in w['nodes'] if i in XY]; t = w.get('tags', {})
    if len(p) > 1 and t and LineString(p).intersects(area): ways.append(dict(t=t, n=[i for i in w['nodes'] if i in XY], p=np.array(p), id=w['id']))

# ---------- Gebaeudegrundrisse ----------
nb = wj['nb']; raw = gzip.open(out + '/buildings.bin').read()
V = np.frombuffer(raw, 'f4', nb * 3).reshape(-1, 3, 3)[..., [0, 2]]; kd = np.frombuffer(raw, 'u1', nb * 2, len(raw) - nb * 2).reshape(-1, 3, 2)[:, 0, 0]
rp = shapely.polygons(V[kd >= 100].astype('f8')); rp = rp[shapely.area(rp) > 1e-3]
BLD = shapely.union_all(shapely.buffer(rp, .02));
bt = shapely.STRtree(shapely.get_parts(BLD)); hitb = lambda g: len(bt.query(g, 'intersects')) > 0

# ---------- Luftbild einlesen (4 Pixel je Meter) ----------
src = work + '/orig'; PX = 4
if not os.path.isdir(src):
    os.makedirs(src)
    for f in glob.glob(out + '/ortho/*.webp'): open(f'{src}/{os.path.basename(f)}', 'wb').write(open(f, 'rb').read())
IMG = np.zeros((H * PX, W * PX, 3), 'u1'); hi = {tuple(k) for k in wj['hi']}
for i in range(6):
    for j in range(12):
        im = Image.open(f'{src}/{"h" if (i, j) in hi else "l"}_{i}_{j}.webp').convert('RGB').resize((288 * PX, 288 * PX), Image.BOX if (i, j) in hi else Image.BILINEAR)
        IMG[j * T * PX:(j + 1) * T * PX, i * T * PX:(i + 1) * T * PX] = np.asarray(im)[16 * PX:272 * PX, 16 * PX:272 * PX]
gi = ndi.uniform_filter(IMG.astype('f4'), (3, 3, 1)); sat = gi.max(2) - gi.min(2); green = gi[..., 1] - np.maximum(gi[..., 0], gi[..., 2])
stop = ndi.binary_opening((green > 7) | (sat > 62), iterations=1)
from rasterio import features
stop |= features.rasterize([(g, 1) for g in shapely.get_parts(BLD)], out_shape=stop.shape, transform=(1 / PX, 0, 0, 0, 1 / PX, 0), dtype='uint8') > 0
del gi

# ---------- Fahrzeuge ----------
cars0 = json.load(open(work + '/yolo/cars.json')); cars0 = [c for c in cars0 if c[8] in ('small vehicle', 'large vehicle') and c[7] > .3 and c[4] > 2.9 and 1.3 < c[5] < 3.4]
def rect(x, z, L, B, a):
    u = np.array([np.cos(a), np.sin(a)]) * L / 2; v = np.array([-np.sin(a), np.cos(a)]) * B / 2; m = np.array([x, z]); return Polygon([m + u + v, m + u - v, m - u - v, m - u + v])
crect = [rect(c[2], c[3], c[4], c[5], c[6]) for c in cars0]

# ---------- Strassennetz ----------
CLS = dict(primary=4.6, secondary=3.6, tertiary=3.2, unclassified=2.7, residential=2.6, living_street=2.5, service=1.75)
roads = [w for w in ways if w['t'].get('highway') in CLS and w['t'].get('tunnel') is None and w['t'].get('area') != 'yes' and w['t'].get('service') != 'parking_aisle' and w['t'].get('surface') not in ('gravel', 'dirt', 'grass', 'compacted', 'ground', 'fine_gravel', 'unpaved')]
MAIN = ('primary', 'secondary', 'tertiary')
def side(t, s):
    o = 'left' if s < 0 else 'right'; v = t.get('sidewalk:' + o) or t.get('sidewalk:both') or t.get('sidewalk')
    if v in ('both', 'yes') or v == o: return 1
    if v is None and t['highway'] in ('primary', 'secondary'): return 1
    return 0
def free_width(p, n, mx):
    s = np.arange(0, mx, .25); q = p[:, None] + n[:, None] * s[None, :, None]; ix = np.clip((q * PX).astype(int), 0, [W * PX - 1, H * PX - 1]); st = stop[ix[..., 1], ix[..., 0]]
    return np.where(st.any(1), s[np.argmax(st, 1)], mx)
quads, sw, strips = [], [], {}
for w in roads:
    t = w['t']; hw = CLS[t['highway']]; ln = LineString(w['p']); L = ln.length
    if t.get('oneway') == 'yes' and t['highway'] in MAIN: hw *= .62
    if t.get('width'):
        try: hw = np.clip(float(t['width']) / 2, 1.2, 5)
        except ValueError: pass
    s = np.unique(np.r_[np.arange(0, L, 1.5), [ln.project(Point(q)) for q in w['p']], L]); P = shapely.get_coordinates(ln.interpolate(s))
    tg = np.gradient(P, axis=0) if len(P) > 1 else np.array([[1, 0]]); tg /= np.linalg.norm(tg, axis=1)[:, None] + 1e-9; nr = np.c_[-tg[:, 1], tg[:, 0]]      # rechts in Fahrtrichtung (z zeigt nach Sueden)
    hs = []
    for sg in (-1, 1):
        fw = ndi.percentile_filter(free_width(P, nr * sg, 9), 60, size=min(len(P), 25), mode='nearest'); sd = side(t, sg)
        h_ = np.clip(fw - (1.5 if sd else .05), .72 * hw, (1.0 if sd else 1.22) * hw); hs.append(ndi.gaussian_filter1d(h_, 4, mode='nearest'))
        if sd:
            a, b = P + nr * sg * (hs[-1][:, None] - .3), P + nr * sg * (hs[-1][:, None] + 1.75); sw += [Polygon([a[k], a[k + 1], b[k + 1], b[k]]).buffer(.02) for k in range(len(P) - 1)]
            sw += [Point(P[k]).buffer(hs[-1][k] + 1.75).intersection(Polygon([P[k], P[k] + nr[k] * sg * 9 - tg[k] * 1.2, P[k] + nr[k] * sg * 9 + tg[k] * 1.2])) for k in range(1, len(P) - 1) if tg[k - 1] @ tg[k + 1] < .985]
    l, r = P - nr * hs[0][:, None], P + nr * hs[1][:, None]
    quads += [Polygon([l[k], l[k + 1], r[k + 1], r[k]]).buffer(.03) for k in range(len(P) - 1)]
    m = np.minimum(*hs); quads += [Point(P[k]).buffer(m[k]) for k in range(1, len(P) - 1) if tg[k - 1] @ tg[k + 1] < .995]
    strips[w['id']] = (P, tg, nr, hs[0], hs[1], s)
quads += [Point(XY[i]).buffer(7) for i, n in N.items() if (n.get('tags') or {}).get('highway') == 'turning_circle' and inside(XY[i])]
print('Strassen', len(roads), 'km', round(sum(LineString(w['p']).length for w in roads) / 1e3, 1), flush=True)
road = shapely.union_all([q for q in quads if q.is_valid]).buffer(3, quad_segs=6).buffer(-3, quad_segs=6)
shapely.prepare(BLD); road = road.difference(BLD.buffer(.1)).intersection(area).buffer(0).simplify(.03)
for w in ways:
    if w['t'].get('footway') == 'sidewalk': sw.append(LineString(w['p']).buffer(.95))
walk = shapely.union_all([q for q in sw if q.is_valid and not q.is_empty]).buffer(.3).buffer(-.3).difference(road).difference(BLD.buffer(.05)).intersection(area)
walk = walk.buffer(-.45, quad_segs=4).buffer(.45, quad_segs=4).difference(road)
walk = shapely.union_all([g for g in shapely.get_parts(walk) if g.geom_type == 'Polygon' and g.area > 6]).simplify(.03)
shapely.prepare(road); shapely.prepare(walk)
rwalk = road.union(walk); shapely.prepare(rwalk)

# ---------- Markierungen und Signale ----------
white, yellow, signs, lights = [], [], [], []
node_ways = defaultdict(list)
for w in roads:
    for k, i in enumerate(w['n']): node_ways[i].append((w, k))
def at(w, i):
    """Querschnitt der Strasse beim Knoten."""
    P, tg, nr, a, b, s = strips[w['id']]; k = int(np.argmin(((P - XY[i]) ** 2).sum(1))); return P[k], tg[k], nr[k], a[k], b[k], k
def strip(p, t, n, a0, a1, b0, b1): return Polygon([p + t * a0 + n * b0, p + t * a1 + n * b0, p + t * a1 + n * b1, p + t * a0 + n * b1])
def put_sign(kind, p, t, n, hw, txt='', off=.45):
    """Signal rechts der Fahrbahn; t = Fahrtrichtung, n = rechts davon. Schaut dem Verkehr entgegen."""
    for back in (0, -1.5, -3, 1.5, -5):
        for o in (off, off + .5, off + 1, off + 1.6, .2):
            q = p + t * back + n * (hw + o); g = Point(q)
            if not inside(q, 3) or road.intersects(g.buffer(.12)) or hitb(g.buffer(.45)): continue
            if any((q[0] - s[1]) ** 2 + (q[1] - s[3]) ** 2 < (.6 if s[0] == kind else 1.2) for s in signs): continue
            signs.append([kind, round(q[0], 2), round(g1(*q) + (.09 if walk.intersects(g) else 0), 2), round(q[1], 2), round(float(np.arctan2(-t[0], -t[1])), 3), txt]); return True
    return False
zebra = []
for i, n in N.items():
    t = n.get('tags') or {}
    if t.get('highway') != 'crossing' or not inside(XY[i], 4): continue
    mk = t.get('crossing:markings'); ok = mk in ('zebra', 'yes') or (mk is None and t.get('crossing') in ('marked', 'zebra', 'uncontrolled', 'traffic_signals'))
    if not ok or i not in node_ways: continue
    w = min((q[0] for q in node_ways[i]), key=lambda q: list(CLS).index(q['t']['highway'])); p, tg, nr, a, b, k = at(w, i); zebra.append((p, tg))
    if a + b < 3.6: continue
    m = int((a + b - .3) // 1.); o0 = -a + (a + b - m + .5) / 2
    for q in range(m): yellow.append(strip(p, tg, nr, -2, 2, o0 + q, o0 + q + .5))
    if w['t']['highway'] != 'service':
        put_sign('zebra', p + tg * -2.4, tg, nr, b)
        if w['t'].get('oneway') != 'yes': put_sign('zebra', p + tg * 2.4, -tg, -nr, a)
zp = np.array([z[0] for z in zebra])
# Vortritt: aus OSM, sonst logisch ergaenzt, wo eine Quartierstrasse in eine Hauptachse muendet
rank = lambda w: list(CLS).index(w['t']['highway'])
def yield_at(w, k, dr, kind):
    """w muendet beim naechsten Knoten in Richtung dr (+1/-1) in eine wichtigere Strasse."""
    n = w['n']; j = k
    while 0 <= j < len(n):
        o = [q for q in node_ways[n[j]] if q[0] is not w and q[0]['t']['highway'] != 'service']
        if o and (j != k or len(o) > 1 or dr == 0 or j in (0, len(n) - 1)): break
        j += dr
    else: return False
    m = min((q[0] for q in o), key=rank); p, tg, nr, a, b, kk = at(m, n[j]); P, t2, n2, a2, b2, s2 = strips[w['id']]; s0 = s2[int(np.argmin(((P - XY[n[j]]) ** 2).sum(1)))]
    sgn = np.sign(((P[int(np.clip(np.searchsorted(s2, s0 - dr * 6), 0, len(P) - 1))] - p) @ nr)) or 1; hm = b if sgn > 0 else a
    dist = abs((P - p) @ nr); cand = np.nonzero((np.sign(s0 - s2) == dr) & (dist > hm + .35))[0] if dr else []
    if not len(cand): return False
    c = cand[np.argmin(abs(s2[cand] - s0))]
    if abs(s2[c] - s0) > 22: return False
    q, t_, n_, hr = P[c], t2[c] * dr, n2[c] * dr, (b2 if dr > 0 else a2)[c]
    if any(np.hypot(*(np.array(y[0]) - q)) < 4 for y in ydone): return True
    ydone.append((q, kind)); hl = hr if w['t'].get('oneway') == 'yes' else 0; lo = -hl + .15; wd = hr - .15 - lo
    if kind == 'stop': white.append(strip(q, t_, n_, -.45, 0, lo, hr - .15))
    else:
        m_ = max(2, int(wd / .75)); st = wd / m_
        for e in range(m_): white.append(Polygon([q + n_ * (lo + e * st + .08), q + n_ * (lo + (e + 1) * st - .08), q + n_ * (lo + (e + .5) * st) - t_ * .62]))
    put_sign(kind, q - t_ * .8, t_, n_, hr); return True
ydone = []
for i, n in N.items():
    t = n.get('tags') or {}; kd_ = {'give_way': 'yield', 'stop': 'stop'}.get(t.get('highway'))
    if not kd_ or not inside(XY[i], 4): continue
    for w, k in node_ways.get(i, [])[:1]:
        dr = {'forward': 1, 'backward': -1}.get(t.get('direction'))
        if dr is None: dr = 1 if k > len(w['n']) / 2 else -1
        yield_at(w, k, dr, kd_)
n_osm = len(ydone)
for w in roads:
    if w['t']['highway'] in MAIN or w['t']['highway'] == 'service': continue
    for k, dr in ((len(w['n']) - 1, 1), (0, -1)):
        i = w['n'][k]
        if inside(XY[i], 6) and any(q[0]['t']['highway'] in MAIN for q in node_ways[i]) and not (w['t'].get('oneway') == 'yes' and dr < 0):
            if not any(np.hypot(*(np.array(y[0]) - XY[i])) < 14 and abs((np.array(y[0]) - XY[i]) @ strips[w['id']][1][-1 if dr > 0 else 0]) > 2 for y in ydone): yield_at(w, k, dr, 'yield')
print('Vortritt OSM', n_osm, 'gesamt', len(ydone), 'Streifen', len(zebra))
# Leitlinien, Radstreifen
junc = np.array([XY[i] for i, q in node_ways.items() if len({r[0]['t'].get('name', r[0]['id']) for r in q if r[0]['t']['highway'] != 'service'}) > 1] or [[0, 0]])
for w in roads:
    t = w['t']; P, tg, nr, a, b, s = strips[w['id']]
    if t.get('lane_markings') == 'no' or not (t['highway'] in MAIN or t.get('lane_markings') == 'yes'): continue
    near = lambda q, r: (len(zp) and (((zp - q) ** 2).sum(1) < r[0] ** 2).any()) or (((junc - q) ** 2).sum(1) < r[1] ** 2).any()
    if t.get('oneway') != 'yes':
        for s0 in np.arange(2, s[-1] - 3, 6.):
            k = int(np.searchsorted(s, s0 + 1.5));
            if k >= len(P) or near(P[k], (4.5, 8)): continue
            k0, k1 = np.searchsorted(s, [s0, s0 + 3]); q = P[k0:min(k1 + 1, len(P))] + nr[k0:min(k1 + 1, len(P))] * ((b - a) / 2)[k0:min(k1 + 1, len(P)), None]
            if len(q) > 1: white.append(LineString(q).buffer(.075, cap_style='flat'))
    if 'lane' in (t.get('cycleway'), t.get('cycleway:both'), t.get('cycleway:right'), t.get('cycleway:left')) or t['highway'] == 'primary':
        for sg, h_ in ((-1, a), (1, b)):
            if t.get('oneway') == 'yes' and sg < 0: continue
            for s0 in np.arange(1, s[-1] - 1.2, 2.):
                k0, k1 = np.searchsorted(s, [s0, s0 + 1.]); k1 = min(max(k1, k0 + 1), len(P) - 1)
                if k0 >= k1 or near(P[k0], (3, 0)): continue
                q0, q1 = P[k0] + nr[k0] * sg * (h_[k0] - 1.45), P[k1] + nr[k1] * sg * (h_[k1] - 1.45); e = q1 - q0; e /= np.linalg.norm(e) + 1e-9
                yellow.append(LineString([q0, q0 + e]).buffer(.075, cap_style='flat'))
# Hauptstrasse, Tempo, Ortstafel, Parkplatz, Lichtsignal
for w in roads:
    t = w['t']; P, tg, nr, a, b, s = strips[w['id']]
    if t['highway'] in ('primary', 'secondary'):
        for s0 in np.arange(35, s[-1] - 10, 230):
            k = np.searchsorted(s, s0); put_sign('main', P[k], tg[k], nr[k], b[k])
            if t.get('oneway') != 'yes': put_sign('main', P[k], -tg[k], -nr[k], a[k])
    if t.get('maxspeed') == '30' and t['highway'] != 'service':
        for k, dr in ((0, 1), (-1, -1)):       # Zonenbeginn: angrenzende Strasse ist schneller
            i = w['n'][k]
            if not inside(XY[i], 5): continue
            if any(q[0]['t'].get('maxspeed', '0').isdigit() and int(q[0]['t'].get('maxspeed', 0)) >= 50 for q in node_ways[i] if q[0] is not w) and not (t.get('oneway') == 'yes' and dr < 0):
                c = min(len(P) - 1, int(np.searchsorted(s, 9))) if dr > 0 else max(0, int(np.searchsorted(s, s[-1] - 9))); put_sign('zone30', P[c], tg[c] * dr, nr[c] * dr, (b if dr > 0 else a)[c])
                if t.get('oneway') != 'yes': put_sign('zone30end', P[c], -tg[c] * dr, -nr[c] * dr, (a if dr > 0 else b)[c])
for i, n in N.items():
    t = n.get('tags') or {}
    if not inside(XY[i], 4): continue
    if t.get('traffic_sign') == 'city_limit':
        w = min(roads, key=lambda q: LineString(q['p']).distance(Point(XY[i]))); p, tg, nr, a, b, k = at(w, i); f = t.get('direction') != 'backward'
        put_sign('town', p, tg if f else -tg, nr if f else -nr, b if f else a, t.get('name', 'Starrkirch-Wil'))
    if t.get('highway') == 'traffic_signals' and i in node_ways:
        w = node_ways[i][0][0]; p, tg, nr, a, b, k = at(w, i); f = t.get('traffic_signals:direction', t.get('direction')) != 'backward'
        if put_sign('light', p, tg if f else -tg, nr if f else -nr, b if f else a): lights.append(signs.pop())
for w in ways:
    if w['t'].get('amenity') == 'parking' and w['t'].get('access') != 'private' and w['t'].get('parking', 'surface') == 'surface' and len(w['p']) > 3:
        c = Polygon(w['p']).exterior; r = min(roads, key=lambda q: LineString(q['p']).distance(c)); q = shapely.get_coordinates(shapely.shortest_line(LineString(r['p']), c))
        P, tg, nr, a, b, s = strips[r['id']]; k = int(np.argmin(((P - q[0]) ** 2).sum(1))); f = (q[1] - q[0]) @ nr[k] >= 0
        if np.hypot(*(q[1] - q[0])) < 14: put_sign('parking', P[k], tg[k] if f else -tg[k], nr[k] if f else -nr[k], b[k] if f else a[k])
print('Signale', Counter(s[0] for s in signs), 'Ampeln', len(lights), flush=True)

# ---------- Flaechen auf das Gelaende legen ----------
def drape(geom, i, j):
    """Polygon an den Gelaendedreiecken zerschneiden: liegt danach exakt auf."""
    tb = box(i * T, j * T, i * T + T, j * T + T); g = geom.intersection(tb)
    if g.is_empty: return np.zeros((0, 3, 2))
    ps = [p for p in shapely.get_parts(g) if p.geom_type == 'Polygon']
    if not ps: return np.zeros((0, 3, 2))
    g = shapely.union_all(ps); shapely.prepare(g); a, b = np.meshgrid(np.arange(i * 128, i * 128 + 128) * 2., np.arange(j * 128, j * 128 + 128) * 2.); a, b = a.ravel(), b.ravel()
    sq = shapely.box(a, b, a + 2, b + 2); k = shapely.intersects(g, sq); a, b = a[k], b[k]
    tr = np.concatenate([np.stack([np.c_[a, b], np.c_[a, b + 2], np.c_[a + 2, b]], 1), np.stack([np.c_[a + 2, b], np.c_[a, b + 2], np.c_[a + 2, b + 2]], 1)]); tp = shapely.polygons(tr)
    k = shapely.intersects(g, tp); tr, tp = tr[k], tp[k]; full = shapely.contains(g, tp); o = [tr[full]]
    pp = shapely.get_parts(shapely.intersection(tp[~full], g)); pp = pp[(shapely.get_type_id(pp) == 3) & (shapely.area(pp) > 1e-4)]
    c = shapely.get_parts(shapely.constrained_delaunay_triangles(pp));
    if len(c): o.append(shapely.get_coordinates(c).reshape(-1, 4, 2)[:, :3])
    return np.concatenate(o)
KERB = .1
kerbA = walk.intersection(road.buffer(.17)); walkA = walk.difference(kerbA)
# Treppen: Stufen folgen dem Gelaende
steps, stepq = [], []
for w in ways:
    if w['t'].get('highway') != 'steps' or w['t'].get('tunnel') or w['t'].get('indoor') == 'yes': continue
    ln = LineString(w['p'])
    if hitb(ln.buffer(.2)) and ln.intersection(BLD).length > .4 * ln.length: continue
    hB = .5 * np.clip(float(w['t']['width']) if w['t'].get('width', '').replace('.', '').isdigit() else 1.7, 1, 4)
    for a, b in zip(w['p'][:-1], w['p'][1:]):
        L = np.hypot(*(b - a)); y0, y1 = g1(*a), g1(*b)
        if L < .5 or not inside(a, 2) or not inside(b, 2): continue
        if y1 < y0: a, b, y0, y1 = b, a, y1, y0
        n_ = int(np.clip(round((y1 - y0) / .165), 1, L / .26)); u = (b - a) / L; v = np.array([-u[1], u[0]])
        for k in range(n_):
            q0, q1 = a + u * L * k / n_, a + u * L * (k + 1) / n_; top = max(g1(*q1), g1(*q0) + .02) + .02; low = min(g1(*(q0 + v * hB)), g1(*(q0 - v * hB)), g1(*q0)) - .25
            c = [q0 - v * hB, q0 + v * hB, q1 + v * hB, q1 - v * hB]; steps.append((c, low, top))
        stepq.append(LineString([a, b]).buffer(hB))
white_, yellow_ = shapely.union_all([w for w in white if w.is_valid]).intersection(road), shapely.union_all([w for w in yellow if w.is_valid]).intersection(road).difference(shapely.union_all(white).buffer(.05))
groups, blob, off = [], [], 0; tot = Counter()
def emit(tile, kind, P3):
    global off
    if not len(P3): return
    o = np.array([tile[0] * T, 0, tile[1] * T]); q = P3.reshape(-1, 3) - o; q = np.rint(np.c_[q[:, 0] * 240, q[:, 1] * 160, q[:, 2] * 240]).clip(0, 65535).astype('u2')
    uq, ix = np.unique(q, axis=0, return_inverse=True); ix = ix.reshape(-1, 3); ix = ix[(ix[:, 0] != ix[:, 1]) & (ix[:, 1] != ix[:, 2]) & (ix[:, 0] != ix[:, 2])]
    groups.append([tile[0], tile[1], kind, off, len(uq), len(ix) * 3]); b = uq.tobytes() + ix.astype('u4').tobytes(); b += b'\0' * (-len(b) % 4); blob.append(b); off += len(b); tot[kind] += len(ix)
up = lambda tr: np.where(((tr[:, 1, 0] - tr[:, 0, 0]) * (tr[:, 2, 1] - tr[:, 0, 1]) - (tr[:, 1, 1] - tr[:, 0, 1]) * (tr[:, 2, 0] - tr[:, 0, 0]) > 0)[:, None, None], tr[:, ::-1], tr)      # Vorderseite nach oben
def lift(tr, dy): tr = up(tr); return np.concatenate([tr[..., :1], (G(tr).reshape(-1, 3) + dy)[..., None], tr[..., 1:]], -1)
def skirt(geom, i, j, dy):
    """Senkrechte Kanten des Trottoirs."""
    g = geom.intersection(box(i * T, j * T, i * T + T, j * T + T)); o = []
    for p in shapely.get_parts(g):
        if p.geom_type != 'Polygon': continue
        p = shapely.geometry.polygon.orient(p)
        for r in [p.exterior, *p.interiors]:
            c = shapely.get_coordinates(shapely.segmentize(r, 1.)); y = G(c); a, b, ya, yb = c[:-1], c[1:], y[:-1], y[1:]
            A, B = np.c_[a[:, 0], ya + dy, a[:, 1]], np.c_[b[:, 0], yb + dy, b[:, 1]]; A0, B0 = A - [0, dy + .12, 0], B - [0, dy + .12, 0]; o += [np.stack([A, B, B0], 1), np.stack([A, B0, A0], 1)]
    return np.concatenate(o) if o else np.zeros((0, 3, 3))
for i in range(6):
    for j in range(12):
        emit((i, j), 0, lift(drape(road, i, j), .02)); emit((i, j), 1, lift(drape(walkA, i, j), KERB))
        kb = [lift(drape(kerbA, i, j), KERB + .004), skirt(walk, i, j, KERB + .002)]; emit((i, j), 2, np.concatenate(kb))
        emit((i, j), 3, lift(drape(white_, i, j), .026)); emit((i, j), 4, lift(drape(yellow_, i, j), .026))
        st = []
        for c, lo, tp in steps:
            if int(c[0][0] // T) != i or int(c[0][1] // T) != j: continue
            q = [np.array([p[0], tp, p[1]]) for p in c]; r = [np.array([p[0], lo, p[1]]) for p in c]; st += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
            for a in range(4): b = (a + 1) % 4; st += [[q[a], r[a], q[b]], [q[b], r[a], r[b]]]
        if st: emit((i, j), 5, np.array(st).clip([i * T, -9, j * T], [i * T + 273, 1e4, j * T + 273]))
open(out + '/roads.bin', 'wb').write(gzip.compress(b''.join(blob), 9, mtime=0)); print('Dreiecke', dict(tot), 'MB', round(os.path.getsize(out + '/roads.bin') / 1e6, 2), 'Stufen', len(steps), flush=True)

# ---------- parkierte Autos ----------
cars = []; mains = [(w, strips[w['id']]) for w in roads]; ctr = np.concatenate([m[1][0] for m in mains]); cid = np.concatenate([np.full(len(m[1][0]), k) for k, m in enumerate(mains)]); coff = np.concatenate([np.arange(len(m[1][0])) for m in mains])
from scipy.spatial import cKDTree
ct = cKDTree(ctr); moving = roofc = 0
FIX = [[900, 640], [870, 1030], [715, 1300], [1062, 610], [880, 1500], [845, 2690]]
for c, r in zip(cars0, crect):
    x, z, L, B, a = c[2:7]
    if r.intersection(BLD).area > .35 * r.area: roofc += 1; continue
    dd, k = ct.query([x, z]); w, S_ = mains[cid[k]]; o = coff[k]; tg, nr = S_[1][o], S_[2][o]; lat = (np.array([x, z]) - S_[0][o]) @ nr; h_ = S_[4][o] if lat > 0 else S_[3][o]
    onroad = road.contains(Point(x, z)); u = np.array([np.cos(a), np.sin(a)]); al = abs(u @ tg)
    if onroad and al > .8 and w['t']['highway'] in MAIN and abs(lat) < h_ - .3: moving += 1; continue       # faehrt gerade
    if onroad and al > .8 and abs(lat) < .9 and dd < 1.5: moving += 1; continue
    if onroad and (any(np.hypot(y[0][0] - x, y[0][1] - z) < 8 for y in ydone) or (((zp - [x, z]) ** 2).sum(1) < 30).any()): moving += 1; continue      # wartet am Vortritt
    if al > .85 and dd < h_ + 3: f = u if (u @ tg) * (1 if lat >= 0 else -1) > 0 else -u     # laengs: Fahrtrichtung der rechten Seite
    else: q = np.array([x, z]) - S_[0][o]; f = u if u @ q > 0 else -u; f = f if rng.random() < .75 else -f      # quer: meist vorwaerts eingeparkt
    ix = np.clip(np.array([[x, z]]) + np.stack(np.meshgrid(np.linspace(-.34, .34, 13) * L, np.linspace(-.3, .3, 5) * B), -1).reshape(-1, 2) @ np.array([u, [-u[1], u[0]]]), 0, [W - .3, H - .3]); px = IMG[(ix[:, 1] * PX).astype(int), (ix[:, 0] * PX).astype(int)].astype('f4')
    lum = px.mean(1); s_ = px.max(1) - px.min(1); lo_, hi_ = np.percentile(lum, [38, 72]); col = np.median(px[(lum >= lo_) & (lum <= hi_)], 0) if np.median(s_) < 40 else np.median(px[s_ >= np.percentile(s_, 50)], 0)
    lin = (col / 255) ** 2.2; m = lin.mean(); lin = np.clip(m + (lin - m) * 1.5, .004, .85); lin = np.where(m > .42, .58 + (lin - m) * .3, lin * (.55 if m < .1 else .8)); rgb = (np.clip(lin, 0, 1) ** (1 / 2.2) * 255).astype(int)
    ty = 2 if c[8] == 'large vehicle' and L < 8 else 3 if L >= 8 else int(rng.random() < .34)
    if ty == 3: ty = 2; L = 7.2
    cars.append([round(x, 2), round(z, 2), round(float(np.arctan2(f[0], f[1])), 3), round(float(np.clip(L * .97, 3.55, 5.1 if ty < 2 else 7.2)), 2), int(rgb[0]) << 16 | int(rgb[1]) << 8 | int(rgb[2]), ty])
# keine Ueberschneidungen
keep, geo = [], []
for c in cars:
    g = rect(c[0], c[1], c[3], 1.75, np.pi / 2 - c[2])
    if any(q.intersects(g) for q in geo if q.distance(g) < .1) or min(np.hypot(c[0] - f[0], c[1] - f[1]) for f in FIX) < 6: continue
    keep.append(c); geo.append(g)
cars = keep; cu = shapely.union_all(geo); shapely.prepare(cu); print('Autos', len(cars), 'fahrend entfernt', moving, 'auf Dach', roofc, Counter(c[5] for c in cars), flush=True)

# ---------- Moebel, Laternen, Baeume aus der Fahrbahn ruecken ----------
def clear(x, z, r=.35):
    p = Point(x, z)
    if not road.intersects(p.buffer(r)) and not cu.intersects(p.buffer(r)): return x, z
    for rr in np.arange(.4, 7, .4):
        for a in np.arange(0, 6.28, .35):
            q = Point(x + np.cos(a) * rr, z + np.sin(a) * rr)
            if inside((q.x, q.y), 1) and not road.intersects(q.buffer(r)) and not cu.intersects(q.buffer(r)) and not hitb(q.buffer(r)): return q.x, q.y
    return None
yy = lambda x, z: round(g1(x, z) + (KERB if walk.intersects(Point(x, z)) else 0), 2)
def shift(L):
    o = []
    for q in L:
        c = clear(q[0], q[2])
        if c: o.append([round(c[0], 2), yy(*c), round(c[1], 2), *q[3:]])
    return o
lamps = []
real = [XY[i] for i, n in N.items() if (n.get('tags') or {}).get('highway') == 'street_lamp' and inside(XY[i], 3)]
for x, z in real:
    c = clear(x, z)
    if c: k = ct.query(c)[1]; q = ctr[k]; lamps.append([round(c[0], 2), yy(*c), round(c[1], 2), round(float(np.arctan2(q[1] - c[1], q[0] - c[0])), 2)])
for q in shift(wj['lamps']):
    if all((q[0] - r[0]) ** 2 + (q[2] - r[2]) ** 2 > 330 for r in lamps): lamps.append(q)
wj['lamps'] = lamps; wj['signs'] = shift(wj['signs']); F = {k: shift(v) if k != 'power_tower' else v for k, v in wj['furniture'].items()}
def nodes(k, v): return [i for i, n in N.items() if (n.get('tags') or {}).get(k) == v and inside(XY[i], 3)]
def face(x, z): q = ctr[ct.query([x, z])[1]]; return round(float(np.arctan2(q[1] - z, q[0] - x)), 2)
def furn(key, pts, r=.4):       # r = Platzbedarf; steht etwas im Weg, wird die naechste freie Stelle gesucht
    o = []
    for x, z in pts:
        c = None
        for d in np.arange(0, 22 if r > 1 else 3, 1.):
            for a in np.arange(0, 6.28, .5 if d else 9):
                q = clear(x + d * np.cos(a), z + d * np.sin(a))
                if q and inside(q, r + 1) and not hitb(Point(q).buffer(r)) and np.ptp(G(np.array([[q[0] + r * u, q[1] + r * v] for u in (-1, 0, 1) for v in (-1, 0, 1)]))) < .35 * r + .3: c = q; break
            if c: break
        if c: o.append([round(c[0], 2), yy(*c), round(c[1], 2), face(*c)])
    F[key] = o
cen = lambda f: [tuple(Polygon(w['p']).centroid.coords[0]) for w in ways if f(w['t']) and len(w['p']) > 3 and inside(Polygon(w['p']).centroid.coords[0], 3)]
furn('picnic', [XY[i] for i in nodes('leisure', 'picnic_table')], 1.2); furn('fountain', [XY[i] for i in nodes('amenity', 'drinking_water') + nodes('amenity', 'fountain')])
furn('recycling', [XY[i] for i in nodes('amenity', 'recycling')], 2.3); furn('info', [XY[i] for i in nodes('tourism', 'information')]); furn('bikes', [XY[i] for i in nodes('amenity', 'bicycle_parking')] + cen(lambda t: t.get('amenity') == 'bicycle_parking'), 1.4)
furn('waste_basket', [XY[i] for i in nodes('amenity', 'waste_basket') + nodes('amenity', 'vending_machine')]); furn('bollard', [XY[i] for i in nodes('barrier', 'bollard')]); furn('fire_hydrant', [XY[i] for i in nodes('emergency', 'fire_hydrant')])
furn('playground', [XY[i] for i in nodes('leisure', 'playground')] + cen(lambda t: t.get('leisure') == 'playground'), 5)
goals = []
for w in ways:
    if w['t'].get('leisure') == 'pitch' and w['t'].get('sport', 'soccer') in ('soccer', 'multi', 'football') and len(w['p']) > 3:
        r = np.array(Polygon(w['p']).minimum_rotated_rectangle.exterior.coords); e = r[1:3] - r[:2]; k = int(np.hypot(*e[1]) > np.hypot(*e[0])); u = e[k] / np.hypot(*e[k]); L = np.hypot(*e[k]); c = r[:4].mean(0)
        if inside(c, 5) and L > 14:
            for s in (-1, 1): q = c + u * s * (L / 2 - 1); goals.append([round(q[0], 2), yy(*q), round(q[1], 2), round(float(np.arctan2(-s * u[1], -s * u[0])), 2), round(float(min(1, L / 60)), 2)])
wj['goals'] = goals
# Leitungen: Masten zur Leitung ausrichten
tow, wires = {}, []
for w in ways:
    if w['t'].get('power') != 'line': continue
    q = [i for i in w['n'] if (N[i].get('tags') or {}).get('power') in ('tower', 'portal')]
    for a, i in enumerate(q):
        p0, p1 = np.array(XY[q[max(0, a - 1)]]), np.array(XY[q[min(len(q) - 1, a + 1)]]); e = p1 - p0
        if np.hypot(*e) > 1: tow[i] = float(np.arctan2(e[1], e[0]))
    for a, b in zip(q[:-1], q[1:]):
        if inside(XY[a]) or inside(XY[b]): wires.append([a, b])
ti = {i: [round(XY[i][0], 2), round(g1(*XY[i]), 2), round(XY[i][1], 2), round(tow[i], 3)] for i in tow}
F['power_tower'] = [v for i, v in ti.items() if inside(XY[i], 1)]; wj['wires'] = [ti[a] + ti[b] for a, b in wires if a in ti and b in ti]
# Gleise
rails = []
for w in ways:
    if w['t'].get('railway') == 'rail' and not w['t'].get('tunnel'):
        g = LineString(w['p']).intersection(box(1, 1, W - 1, H - 1))
        for p in shapely.get_parts(g):
            if p.length > 6:
                n_ = max(2, int(p.length / 4) + 1); q = shapely.get_coordinates(p.interpolate(np.linspace(0, p.length, n_))); y = G(q); s_ = np.arange(n_) * p.length / max(1, n_ - 1); y = np.max(np.median(np.stack([np.r_[[y[0]] * k, y][:n_] if k >= 0 else np.r_[y, [y[-1]] * -k][-n_:] for k in range(-2, 3)]), 0)[None] - .012 * np.abs(s_[:, None] - s_[None]), 1); y = ndi.gaussian_filter1d(y, 1.5, mode='nearest') + (.0 if not w['t'].get('bridge') else .1); rails.append([round(float(v), 2) for r in np.c_[q[:, 0], y, q[:, 1]] for v in r])
wj['rails'] = rails
# Zaeune und Mauern
fen = []
for w in ways:
    b = w['t'].get('barrier')
    if b in ('fence', 'wall', 'guard_rail'):
        q = shapely.get_coordinates(shapely.segmentize(LineString(w['p']), 2.5)); q = [p for p in q if inside(p, 1)]
        if len(q) > 1: fen.append([1 if b == 'wall' else 0, *[round(float(v), 2) for p in q for v in (p[0], g1(*p), p[1])]])
wj['fences'] = fen
# Baeume und Hecken aus Fahrbahn, Trottoir und Autos
m = wj['nt']; b = gzip.open(out + '/trees.bin').read(); tq = np.frombuffer(b, 'u2', m * 4).reshape(m, 4).copy(); tc = np.frombuffer(b, 'u1', m * 3, m * 8).reshape(m, 3); tk = np.frombuffer(b, 'u1', m, m * 11)
xy = tq[:, :2] / 20.; big = rwalk.buffer(.25).union(cu.buffer(.35)).union(shapely.union_all(stepq)); shapely.prepare(big); bad = shapely.contains_xy(big, xy[:, 0], xy[:, 1]); ok = np.ones(m, bool); mv = 0
for i in np.nonzero(bad)[0]:
    if tk[i] == 3: ok[i] = False; continue
    q = shapely.get_coordinates(shapely.shortest_line(Point(xy[i]), big.boundary))[1]; e = q - xy[i]; q = q + e / (np.hypot(*e) + 1e-6) * .35
    if inside(q, 1) and np.hypot(*e) < 4 and not hitb(Point(q).buffer(.3)): tq[i] = [q[0] * 20, q[1] * 20, g1(*q) * 50, tq[i, 3]]; mv += 1
    else: ok[i] = False
wj['nt'] = int(ok.sum()); open(out + '/trees.bin', 'wb').write(gzip.compress(tq[ok].tobytes() + tc[ok].tobytes() + tk[ok].tobytes(), 9, mtime=0)); print('Baeume verschoben', mv, 'entfernt', int((~ok).sum()))
# Strassenraum in die Bodenmaske (kein Gras auf dem Trottoir)
mk = np.asarray(Image.open(work + '/mask0.png' if os.path.exists(work + '/mask0.png') else out + '/mask.png').convert('RGB')).astype('f4'); Image.fromarray(mk.astype('u1')).save(work + '/mask0.png')
rb = features.rasterize([(g, 1) for g in shapely.get_parts(rwalk)], out_shape=(H * 4, W * 4), transform=(.25, 0, 0, 0, .25, 0), dtype='uint8').reshape(H, 4, W, 4).mean((1, 3)) * 255; mk[..., 1] = np.maximum(mk[..., 1], rb); mk[..., 0] *= 1 - rb / 255
Image.fromarray(mk.astype('u1')).save(out + '/mask.png', optimize=True)
wj['furniture'] = F; wj['cars'] = cars; wj['roads'] = groups; wj['tsigns'] = signs; wj['lights'] = lights
json.dump(wj, open(out + '/world.json', 'w'), ensure_ascii=False, separators=(',', ':')); print({k: len(v) for k, v in F.items()}, 'Tore', len(goals), 'Leitungen', len(wj['wires']), 'Gleise', len(rails), 'Zaeune', len(fen))
json.dump(dict(cars=[[c[2], c[3], c[4], c[5], c[6]] for c in cars0]), open(work + '/yolo/erase.json', 'w'))
