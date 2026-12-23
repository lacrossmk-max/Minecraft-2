#!/usr/bin/env python3
"""Luftbild-Kacheln (SWISSIMAGE) und Fernpanorama fuer starrkirch/ laden.
Aufruf: fetch_images.py <arbeitsordner> <assets-ordner> <hi|lo|far>"""
import json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np, rasterio
from rasterio.enums import Resampling
from rasterio.merge import merge
from rasterio.windows import from_bounds
from PIL import Image
work, out, what = sys.argv[1:4]
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MULTIPLEX='YES', VSI_CACHE='TRUE')
E0, N1, T, M = 2636000, 1245350, 256, 16
STAC = 'https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissimage-dop10/items'

def tile(e, n, px0):
    return f'/vsicurl/https://data.geo.admin.ch/ch.swisstopo.swissimage-dop10/swissimage-dop10_2024_{e}-{n}/swissimage-dop10_2024_{e}-{n}_0.1_2056.tif'

def region(l, b, r, t, px):
    """Quadratischer Ausschnitt, zusammengesetzt aus den km-Kacheln; fehlende Raender werden repliziert."""
    res = (r - l) / px
    a = np.zeros((px, px, 3), 'u1'); ok = np.zeros((px, px), bool)
    for e in range(max(2636, int(l // 1000)), int(r // 1000) + 1):
        for n in range(int(b // 1000), int(t // 1000) + 1):
            x0, x1 = max(l, e * 1000), min(r, e * 1000 + 1000); y0, y1 = max(b, n * 1000), min(t, n * 1000 + 1000)
            c0, c1 = round((x0 - l) / res), round((x1 - l) / res); r0, r1 = round((t - y1) / res), round((t - y0) / res)
            if c1 <= c0 or r1 <= r0: continue
            with rasterio.open(tile(e, n, px)) as d:
                p = d.read((1, 2, 3), window=from_bounds(x0, y0, x1, y1, d.transform), out_shape=(3, r1 - r0, c1 - c0), resampling=Resampling.average)
            a[r0:r1, c0:c1] = p.transpose(1, 2, 0); ok[r0:r1, c0:c1] = True
    if not ok[:, 0].all():
        c = int(np.argmax(ok[px // 2])); a[:, :c] = a[:, c:c + 1]
    return a

def job(k):
    i, j, hi = k
    f = f'{out}/ortho/{"h" if hi else "l"}_{i}_{j}.webp'
    if os.path.exists(f): return
    l, t = E0 + i * T - M, N1 - j * T + M
    a = region(l, t - T - 2 * M, l + T + 2 * M, t, 2048 if hi else 576)
    Image.fromarray(a).save(f, quality=72 if hi else 78, method=5)

if what == 'lo':
    list(ThreadPoolExecutor(12).map(job, [(i, j, 0) for i in range(6) for j in range(12)]))
elif what == 'hi':
    ks = [(i, j, 1) for i, j in json.load(open(f'{work}/hi.json'))]
    list(ThreadPoolExecutor(12).map(job, ks))
elif what == 'far':
    best, u = {}, STAC + '?bbox=7.835,47.285,8.02,47.41&limit=100'
    while u:
        j = json.load(urllib.request.urlopen(u))
        for f in j['features']:
            t = f['id'].split('_')[-1]
            if f['id'] > best.get(t, ('',))[0]:
                h = [a['href'] for k, a in f['assets'].items() if '_2_2056' in k]
                if h: best[t] = (f['id'], h[0])
        u = next((l['href'] for l in j.get('links', []) if l['rel'] == 'next'), None)
    E, N, S = 2630, 1238, 13
    px = 2048; A = np.zeros((px, px, 3), 'u1'); A[:] = (70, 90, 55)
    def g(it):
        t, (_, h) = it; e, n = map(int, t.split('-'))
        if not (E <= e < E + S and N <= n < N + S): return
        f = f'{work}/far/{t}.tif'
        if not os.path.exists(f): urllib.request.urlretrieve(h, f)
        c0, c1 = round((e - E) * px / S), round((e - E + 1) * px / S); r0, r1 = round((N + S - 1 - n) * px / S), round((N + S - n) * px / S)
        with rasterio.open(f) as d: A[r0:r1, c0:c1] = d.read((1, 2, 3), out_shape=(3, r1 - r0, c1 - c0), resampling=Resampling.average).transpose(1, 2, 0)
    list(ThreadPoolExecutor(12).map(g, best.items()))
    Image.fromarray(A).save(f'{out}/far.webp', quality=80, method=5)
    # Hoehen: Terrarium-Kacheln (Terrain Tiles auf AWS)
    from pyproj import Transformer
    import math, io
    tr = Transformer.from_crs(2056, 4326, always_xy=True); z = 13; G = 261
    ee, nn = np.meshgrid(np.linspace(E * 1000, (E + S) * 1000, G), np.linspace((N + S) * 1000, N * 1000, G))
    lo, la = tr.transform(ee, nn); k = 2 ** z * 256
    X = (lo + 180) / 360 * k; Y = (1 - np.arcsinh(np.tan(np.radians(la))) / math.pi) / 2 * k
    tx, ty = range(int(X.min()) // 256, int(X.max()) // 256 + 1), range(int(Y.min()) // 256, int(Y.max()) // 256 + 1)
    D = np.zeros((len(ty) * 256, len(tx) * 256), 'f4')
    def q(c):
        a = np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{c[0]}/{c[1]}.png').read())).convert('RGB')).astype('f4')
        D[(c[1] - ty[0]) * 256:(c[1] - ty[0] + 1) * 256, (c[0] - tx[0]) * 256:(c[0] - tx[0] + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    list(ThreadPoolExecutor(12).map(q, [(a, b) for a in tx for b in ty]))
    from scipy.ndimage import map_coordinates
    h = map_coordinates(D, [Y - ty[0] * 256, X - tx[0] * 256], order=1)
    np.save(f'{work}/far.npy', h.astype('f4')); print('far', h.min(), h.max(), len(best))
print(what, 'ok')
