#!/usr/bin/env python3
"""Dachfenster und Solarfelder im Luftbild auf den Dachflaechen suchen -> starrkirch/assets/dach.json
Aufruf: detect_roof.py [Ordner fuer Kontrollbilder]. Zeile: [art, x, y, z (cm), Breite, Hoehe (cm), Winkel der Traufe (mrad), Neigung (mrad)]; art 0 Fenster, 1 Solar."""
import gzip, json, sys, pathlib, collections, numpy as np
from PIL import Image
from scipy import ndimage as nd
A = pathlib.Path(__file__).parent.parent / 'starrkirch/assets'; W = json.load(open(A / 'world.json', encoding='utf-8')); n = W['nb']; hi = {tuple(h) for h in W['hi']}
buf = gzip.decompress((A / 'buildings.bin').read_bytes()); pos = np.frombuffer(buf, 'f4', n * 3).reshape(-1, 3, 3); kind = np.frombuffer(buf, 'u1', n * 2, n * 23).reshape(-1, 3, 2)[:, 0, 0]
R = .1; tiles = {}; out = []; dbg = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1][0] != '-' else None; sheet = []
def tile(i, j):
    if (i, j) not in tiles: tiles[i, j] = np.asarray(Image.open(A / f'ortho/h_{i}_{j}.webp').convert('RGB')).astype('f4')
    return tiles[i, j]
T = pos[kind >= 100].astype('f8'); N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); L = np.linalg.norm(N, axis=1); ok = L > .02; T, N, L = T[ok], N[ok], L[ok]; N /= L[:, None]; N *= np.sign(N[:, 1])[:, None]
ok = N[:, 1] > .5; T, N = T[ok], N[ok]
# zusammenhaengende, gleich geneigte Dreiecke bilden eine Dachflaeche
par = list(range(len(T)))
def find(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
E = collections.defaultdict(list)
for t in range(len(T)):
    k = [tuple(np.round(p * 20).astype(int)) for p in T[t]]
    for a in range(3): E[frozenset((k[a], k[(a + 1) % 3]))].append(t)
for l in E.values():
    for q in l[1:]:
        if N[l[0]] @ N[q] > .999: par[find(q)] = find(l[0])
G = collections.defaultdict(list)
for t in range(len(T)): G[find(t)].append(t)
for g in G.values():
    P = T[g]; m = N[g].mean(0); m /= np.linalg.norm(m); c = P.reshape(-1, 3).mean(0); flat = m[1] > .995
    i, j = int(c[0] // 256), int(c[2] // 256)
    if (i, j) not in hi: continue
    if flat:       # Richtung der laengsten Kante
        e = (P[:, [1, 2, 0]] - P).reshape(-1, 3); e = e[np.argmax((e ** 2).sum(1))]; X = np.array([e[0], 0, e[2]])
    else: X = np.array([m[2], 0, -m[0]])
    X /= np.linalg.norm(X); Y = np.cross(m, X); Y = Y if flat or Y[1] > 0 else -Y; X = np.cross(Y, m)
    q = P - c; U, V = q @ X, q @ Y; u0, v0 = U.min(), V.min(); w, h = int((U.max() - u0) / R) + 1, int((V.max() - v0) / R) + 1
    if w * h > 4e6 or w < 25 or h < 20: continue
    uu, vv = np.meshgrid(u0 + (np.arange(w) + .5) * R, v0 + (np.arange(h) + .5) * R); mask = np.zeros((h, w), bool)
    for a, b in zip(U, V):
        d = (b[1] - b[2]) * (a[0] - a[2]) + (a[2] - a[1]) * (b[0] - b[2])
        if abs(d) < 1e-6: continue
        s = ((b[1] - b[2]) * (uu - a[2]) + (a[2] - a[1]) * (vv - b[2])) / d; t = ((b[2] - b[0]) * (uu - a[2]) + (a[0] - a[2]) * (vv - b[2])) / d; mask |= (s >= 0) & (t >= 0) & (s + t <= 1)
    if mask.sum() * R * R < 10: continue
    w3 = c[:, None, None] + X[:, None, None] * uu + Y[:, None, None] * vv; im = tile(i, j); S = im.shape[0] / 288
    px = [(w3[2] - j * 256 + 16) * S - .5, (w3[0] - i * 256 + 16) * S - .5]; I = np.stack([nd.map_coordinates(im[..., k], px, order=1, mode='nearest') for k in range(3)], -1)
    inn = nd.binary_erosion(mask, iterations=3); med = np.median(I[inn], 0) if inn.any() else np.median(I[mask], 0); lum = I.mean(-1); blue = I[..., 2] - I[..., 0]; mb = med[2] - med[0]; ml = med.mean(); hits = []; dist = nd.distance_transform_edt(np.pad(mask, 1))[1:-1, 1:-1]
    def boxes(B, amin, amax, fill, asp, art):
        lab, k = nd.label(B)
        for s, sl in enumerate(nd.find_objects(lab), 1):
            z = lab[sl] == s; H, Wd = z.shape; ar = z.sum() * R * R; z = nd.binary_fill_holes(z)
            if not amin <= ar <= amax or z.sum() < fill * H * Wd or not 1 / asp <= Wd / H <= asp or min(H, Wd) < 5: continue
            y0, x0 = sl[0].start, sl[1].start
            if art == 1:       # Modulraster: feine senkrechte Fugen; Schatten und dunkle Ziegel haben keine
                p = lum[y0 + 2:y0 + H - 2, x0 + 2:x0 + Wd - 2].mean(0); p = p - nd.median_filter(p, 9); g = float(np.std(p))
                if '-v' in sys.argv: print(f'{c[0]:.0f},{c[2]:.0f} g{g:.1f} {Wd}x{H} rand{dist[y0:y0 + H, x0:x0 + Wd].min():.0f} voll{Wd * H / mask.sum():.2f}')
                if g < (2.2 if flat else 2.4) or (flat and (Wd * H < 800 or min(Wd, H) < 15)) or (min(Wd, H) < 23 and max(Wd, H) > 30 and Wd < H): continue
            elif dist[y0:y0 + H, x0:x0 + Wd].min() < 5 or (y0 + H > .8 * h and lum[y0:y0 + H, x0:x0 + Wd].mean() > ml + 18): continue       # Rand, Kamin am First
            hits.append((art, x0, y0, Wd, H))
    # Solar: dunkel, eher blau als das Dach oder deutlich dunkler, gross und rechteckig
    sol = (lum < 95) & (blue > -2) & ((blue - mb > 9) | (ml > lum + 28) | ((ml < 80) & (mb > 3))) & mask; sol = nd.binary_opening(nd.binary_closing(sol, iterations=3) & mask, iterations=6)
    boxes(sol, 4, 900, .78, 14, 1); used = nd.binary_dilation(sol, iterations=4)
    if not flat:
        loc = nd.median_filter(blue[::3, ::3], 11); loc = np.kron(loc, np.ones((3, 3)))[:h, :w]; ll = nd.median_filter(lum[::3, ::3], 11); ll = np.kron(ll, np.ones((3, 3)))[:h, :w]
        frei = inn & ~used; seen = np.zeros_like(mask)
        for B in [blue - loc > 13, blue - loc > 8, lum - ll > 22, lum - ll > 40, (ll - lum > 16) & (blue - loc > 0)]:      # mehrere Schwellen, erster Treffer gilt
            k0 = len(hits); boxes(nd.binary_opening(nd.binary_closing(B & frei & ~seen, iterations=1), iterations=2), .45, 2.4, .76, 2.0, 0)
            for _, x, y, a, b in hits[k0:]: seen[max(0, y - 6):y + b + 6, max(0, x - 6):x + a + 6] = 1
    for art, x, y, a, b in hits:
        p = c + X * (u0 + (x + a / 2) * R) + Y * (v0 + (y + b / 2) * R); out.append([art, *(round(float(v) * 100) for v in p), a * 10, b * 10, round(float(np.arctan2(-X[2], X[0])) * 1000), round(float(np.arccos(min(1, m[1]))) * 1000)])
    if dbg and (hits or (c[0] > 700 and c[0] < 800 and c[2] < 580 and c[2] > 540)):
        J = np.where(mask[..., None], I, I * .5).astype('u1').copy()
        for art, x, y, a, b in hits:
            col = (255, 0, 0) if art else (0, 255, 0); J[y, x:x + a] = J[y + b - 1, x:x + a] = col; J[y:y + b, x] = J[y:y + b, x + a - 1] = col
        sheet.append((c, J[::-1]))
(A / 'dach.json').write_text(json.dumps(out, separators=(',', ':'))); print(len(G), 'Flaechen', sum(o[0] == 0 for o in out), 'Fenster', sum(o[0] for o in out), 'Solar')
if dbg:
    from PIL import ImageDraw
    sheet.sort(key=lambda s: -s[1].shape[0]); pg = Image.new('RGB', (1800, 1500)); D = ImageDraw.Draw(pg); x = y = rh = 0; k = 0
    for c, J in sheet:
        if x + J.shape[1] > 1800: x = 0; y += rh + 14; rh = 0
        if y + J.shape[0] > 1500: pg.save(dbg / f'd{k}.png'); k += 1; pg = Image.new('RGB', (1800, 1500)); D = ImageDraw.Draw(pg); x = y = rh = 0
        pg.paste(Image.fromarray(J), (x, y)); D.text((x, y + J.shape[0]), f'{c[0]:.0f},{c[2]:.0f}', fill=(255, 255, 0)); x += J.shape[1] + 8; rh = max(rh, J.shape[0])
    pg.save(dbg / f'd{k}.png'); print(k + 1, 'Blaetter')
