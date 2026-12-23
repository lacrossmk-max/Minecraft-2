#!/usr/bin/env python3
"""Briefkaesten, Container, Anhaenger, Beete und Pflaster vor den Haeusern -> starrkirch/assets/klein.json
Aufruf: kleinteile.py quellen/umrisse_osm.json [Kontrollbild-Ordner]. Lage je Haus: u = nach rechts (von der Strasse aus gesehen), v = Abstand von der Fassade; None = am Strassenrand.
Alles wird an einen freien Platz geschoben: nicht auf Strasse, Trottoir, Haus, Auto oder Baum."""
import gzip, json, sys, pathlib, zlib, numpy as np, shapely as sh
from shapely.geometry import Polygon, Point, box
from shapely.ops import nearest_points, unary_union
R = pathlib.Path(__file__).parent.parent / 'starrkirch'; W = json.load(open(R / 'assets/world.json', encoding='utf-8')); buf = gzip.decompress((R / 'assets/roads.bin').read_bytes())
U = (R / 'src/umriss.js').read_text(encoding='utf-8'); U = json.loads(U[U.index('{'):U.rindex('}') + 1]); U = {k: [Polygon([(p[i] / 10, p[i + 1] / 10) for i in range(0, len(p), 2)]).buffer(0) for p in v] for k, v in U.items()}
tri = {0: [], 1: []}
for i, j, kind, off, nv, ni in W['roads']:
    if kind > 2: continue
    q = np.frombuffer(buf, 'u2', nv * 3, off).reshape(-1, 3) / 240.; ix = np.frombuffer(buf[off + nv * 6:off + nv * 6 + ni * 4], 'u4').reshape(-1, 3); P = np.stack([q[:, 0] + i * 256, q[:, 2] + j * 256], 1)[ix]
    d = np.cross(np.c_[P[:, 1] - P[:, 0], np.zeros(len(P))], np.c_[P[:, 2] - P[:, 0], np.zeros(len(P))])[:, 2]; tri[min(kind, 1)].append(P[abs(d) > 1e-4])
tri = np.concatenate([np.concatenate(v) for v in tri.values()]); road = sh.polygons(np.concatenate([tri, tri[:, :1]], 1)); rt = sh.STRtree(road)
house = [Polygon(b[0]).buffer(0) for b in json.load(open(sys.argv[1], encoding='utf-8'))]; ht = sh.STRtree(house); cars = [Point(c[0], c[1]).buffer(1.9) for c in W['cars']]; ct = sh.STRtree(cars)
tr = gzip.decompress((R / 'assets/trees.bin').read_bytes()); m = W['nt']; t = np.frombuffer(tr, 'u2', m * 4).reshape(-1, 4)[:, :2] / 20.; k = np.frombuffer(tr, 'u1', m, m * 11); tt = sh.STRtree(sh.points(t[k != 3])); th = sh.STRtree(sh.points(t[k == 3])); used = []
bb = gzip.decompress((R / 'assets/buildings.bin').read_bytes()); nb = W['nb']; BP = np.frombuffer(bb, 'f4', nb * 3).reshape(-1, 3, 3).astype('f8'); BK = np.frombuffer(bb, 'u1', nb * 2, nb * 23).reshape(-1, 3, 2)[:, 0, 0]
Q = BP[BK < 100][:, :, [0, 2]]; e = (Q - Q[:, [1, 2, 0]]) ** 2; i = e.sum(2).argmax(1); wt = sh.STRtree(sh.linestrings(np.stack([Q[range(len(Q)), i], Q[range(len(Q)), (i + 1) % 3]], 1)))      # Waende im Modell
Q = BP[BK >= 100][:, :, [0, 2]]; a = np.abs((Q[:, 1, 0] - Q[:, 0, 0]) * (Q[:, 2, 1] - Q[:, 0, 1]) - (Q[:, 1, 1] - Q[:, 0, 1]) * (Q[:, 2, 0] - Q[:, 0, 0])); Q = Q[a > .01]; dt = sh.STRtree(sh.polygons(np.concatenate([Q, Q[:, :1]], 1)))      # Daecher
near = lambda g, d: unary_union([road[q] for q in rt.query(g.buffer(d))])
def front(key):
    P = unary_union(U[key]); s = near(P, 30)
    if s.is_empty: return
    p, r = nearest_points(P, s); n = np.array([r.x - p.x, r.y - p.y]); L = np.hypot(*n)
    if L < .4: n = np.array(P.centroid.coords[0]); n = np.array([p.x, p.y]) - n; n /= np.hypot(*n)
    else: n /= L
    c = P.centroid; X = np.array([n[1], -n[0]]); mid = X @ np.array([c.x - p.x, c.y - p.y]); return np.array([p.x, p.y]) + X * mid * .7, X, n, L, s, P
GR = dict(brief=(.5, .5), tonne=(.7, .8), container=(1.4, 1.2), wohnwagen=(5.2, 2.3), pferd=(3.6, 2), flach=(3.4, 1.8), plane=(3.8, 1.9), karre=(4, 1.9), trampolin=(3.4, 3.4), holz=(3.2, .7), beet=(2.6, .9), kuebel=(1.5, .6), velo=(1.7, .5), tisch=(1.8, 1.4), bank=(1.8, .7), fels=(1.3, 1), pfahl=(.4, .4), kugeln=(1.6, 1), schild=(1.6, .3), unterstand=(3.2, 1.6), robidog=(.3, .3))
nx, nz = W['w'] // 2 + 1, W['h'] // 2 + 1; HT = np.frombuffer(gzip.decompress((R / 'assets/terrain.bin').read_bytes()), 'i2')[:nx * nz].reshape(nz, nx).astype('i8').copy(); HT[:, 0] = HT[:, 0].cumsum(); HT = HT.cumsum(1) / 100
def hoehe(x, z):
    x, z = x / 2, z / 2; i, j = int(x), int(z); u, v = x - i, z - j; return (HT[j, i] * (1 - u) + HT[j, i + 1] * u) * (1 - v) + (HT[j + 1, i] * (1 - u) + HT[j + 1, i + 1] * u) * v
def eben(g):
    h = [hoehe(*p) for p in g.exterior.coords[:4]]; return g.area < 4 or max(h) - min(h) < .45
def frei(g):
    return not len(wt.query(g, 'dwithin', .06)) and (g.area < 1.6 or not len(dt.query(g, 'intersects')) and not len(th.query(g, 'dwithin', .6))) and not len(th.query(g, 'dwithin', .15)) and not any(road[q].intersects(g) for q in rt.query(g)) and not any(house[q].intersects(g) for q in ht.query(g)) and not any(cars[q].intersects(g) for q in ct.query(g)) and not len(tt.query(g, 'dwithin', .3)) and not any(q.intersects(g) for q in used)
def setz(art, key, u=0, v=None, quer=0, weit=5):
    F = front(key)
    if not F: return
    o, X, n, L, s, P = F; w, d = GR[art]; best = None
    v0 = max(L - d / 2 - .25, d / 2 + .3) if v is None else v
    for r in np.arange(0, weit, .4):
        for a in np.linspace(0, 2 * np.pi, max(1, int(r * 5)), endpoint=False):
            uu, vv = u + r * np.cos(a), v0 + r * np.sin(a) * (.5 if v is None else 1)
            if art == 'beet': vv = min(vv, d / 2 + .35 + r * .2)
            c = o + X * uu + n * vv; A, B = (n, X) if quer else (X, n); g = Polygon([c + A * i * w / 2 + B * j * d / 2 for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]])
            if frei(g) and eben(g) and (art == 'beet' or frei(g.buffer(.05))): best = c, A, g; break
        if best: break
    if not best: miss.append((art, key)); return
    c, A, g = best; used.append(g.buffer(.15)); f = n if not quer else X; O.append([art, round(c[0], 2), round(c[1], 2), round(float(np.arctan2(A[1], A[0])), 3), 1 if (A[0] * n[1] - A[1] * n[0]) > 0 else -1, zlib.crc32((art + key).encode()) % 997])
def pflaster(muster, key, u, w):
    F = front(key)
    if not F or F[3] < 1: return
    o, X, n, L, s, P = F; g = Polygon([o + X * (u + i * w / 2) + n * v for i, v in [(-1, -3), (1, -3), (1, min(L, 14) + 5), (-1, min(L, 14) + 5)]]); bl = unary_union([house[q] for q in ht.query(g)] + [P])
    line = s.buffer(.01); g = g.difference(line).difference(bl.buffer(.02)); gs = [q for q in getattr(g, 'geoms', [g]) if q.distance(Point(o + X * u + n * min(1, L / 2))) < .6 and q.area > 4]
    if not gs: miss.append(('pflaster', key)); return
    g = max(gs, key=lambda q: q.area).simplify(.03); x0, y0, x1, y1 = g.bounds; T = []
    for a in np.arange(np.floor(x0), x1):
        for b in np.arange(np.floor(y0), y1):
            z = g.intersection(box(a, b, a + 1, b + 1))
            if z.area > .002:
                for q in sh.constrained_delaunay_triangles(z).geoms: T += [round(v * 100) for p in list(q.exterior.coords)[:3] for v in p]
    PF.append([muster, round(float(np.arctan2(X[1], X[0])), 3), T]); FL.append(g)
O, PF, FL, miss = [], [], [], []
for a in [('dunkel', 'Ki 5', 0, 17), ('sechseck', 'Ws 3', 0, 13), ('kopf', 'Ws 4', -4, 9), ('verbund', 'Ws 1', 2, 10), ('kies', 'Wa 2', 2, 8), ('rot', 'Ch 12', 0, 12), ('verbund', 'Ch 20', 5, 6), ('verbund', 'We 31', 0, 8), ('kopf', 'We 43', -4, 7), ('verbund', 'Wh 4', 0, 10), ('kies', 'Un 3', -3, 9), ('verbund', 'Bu 35', 0, 8), ('verbund', 'Bu 32', 0, 6), ('rot', 'Wr 9', 2, 6), ('verbund', 'Do 13', 0, 5), ('kies', 'Wa 1', -5, 6), ('verbund', 'Ju 3', 4, 5), ('verbund', 'Ch 11', 0, 14), ('dunkel', 'We 1', 0, 9), ('kopf', 'Ch 6', 3, 6), ('verbund', 'Bu 39', 5, 6), ('rot', 'Do 9', 5, 4)]: pflaster(*a)
for a in [('container', 'Ki 5', -9.5), ('kuebel', 'Ki 5', 3.5, 2.5, 1), ('kuebel', 'Ki 5', 4.5, 5, 1), ('velo', 'Ki 5', -7, 1.2), ('pferd', 'Ws 9', 4, 6), ('holz', 'Ws 9', 11, 3), ('karre', 'Ws 4', 0, 3), ('beet', 'Ws 4', 6, .6), ('holz', 'Ws 1', 5, .7), ('plane', 'Wa 2', -8, None, 0, 12), ('flach', 'Wa 2', -5, 4, 1), ('tonne', 'Wa 2', -9), ('kugeln', 'Wa 2', 4, 2.5), ('tisch', 'Wa 2', -1, 1.5), ('trampolin', 'Wa 1', 6, 6, 0, 9), ('velo', 'Wa 1', 1, 1.2), ('tonne', 'Ch 12', -7, 1.5), ('wohnwagen', 'Ch 20', 8, 3, 1, 9), ('tisch', 'Ch 20', 1, 1.6), ('beet', 'Ch 20', -3, 2), ('beet', 'Ch 20', 2, 2), ('kuebel', 'Ch 20', 0, 4), ('container', 'Ch 22', 5), ('tonne', 'Ch 22', 7), ('wohnwagen', 'Bu 47', 5, 4, 0, 16), ('tonne', 'We 2', 3), ('kuebel', 'We 2', 0, 1.6), ('tonne', 'We 14', 2), ('tonne', 'We 20', 2), ('bank', 'Un 39', 5, 4, 0, 9), ('pfahl', 'Un 39', 1, 5, 0, 9), ('pfahl', 'Un 39', 2, 5, 0, 9), ('fels', 'Un 39', -3, 5, 0, 9), ('fels', 'Un 40', 3, 5, 0, 9), ('beet', 'Un 40', -2, .6), ('beet', 'Un 40', 2, .6), ('unterstand', 'Mh 5', 5, None, 0, 12), ('schild', 'Mh 3a', -9, None, 0, 9), ('fels', 'Ki 2', 0), ('fels', 'Ki 2', 4), ('robidog', 'Ni 2', 9), ('robidog', 'Bu 57', 5), ('robidog', 'Ws 9', -6), ('holz', 'Bu 57', 6, .8), ('trampolin', 'We 9', 6, 5, 0, 9), ('trampolin', 'Bu 35', -8, 5, 0, 9), ('plane', 'Do 6', 12, 4, 0, 9), ('karre', 'Bu 2', 14, 3, 0, 9), ('fels', 'Bu 39', -5), ('fels', 'Bu 39', -3), ('kuebel', 'Bu 27', -5, 2)]: setz(*a)
gross = {'Mh', 'Ni', 'Ha', '@9'}; seen = set()      # Einfamilienhaeuser: Briefkasten am Strassenrand, dazu Tonne, Beet, Velo oder Tisch
for key in U:
    c = tuple(np.round(U[key][0].centroid.coords[0]))
    if c in seen: continue
    seen.add(c); h = zlib.crc32(key.encode()); b = sum(p.area for p in U[key])
    if key[:2] in gross and b > 260: continue
    if key == 'Do 1' or (key[0] == '@'): continue
    setz('brief', key, -2.5 + h % 5, weit=6)
    if h % 3 == 0: setz('tonne', key, 4 - h % 9, 1, weit=4)
    if h % 5 < 3: setz('beet', key, 3 - h % 7, .8, weit=4)
    if h % 7 == 1: setz('velo', key, 5 - h % 11, .6, weit=4)
    if h % 6 == 2: setz('tisch', key, 4 - h % 8, 2, weit=5)
    if h % 4 == 1: setz('kuebel', key, 4 - h % 8, .7, weit=3)
(R / 'assets/klein.json').write_text(json.dumps(dict(o=O, p=PF), separators=(',', ':'))); import collections
print(dict(collections.Counter(o[0] for o in O)), len(PF), 'Pflasterflaechen', round(sum(g.area for g in FL)), 'm2, ohne Platz:', len(miss), [q for q in miss if q[0] != 'brief'][:25])
