#!/usr/bin/env python3
"""Fahrzeuge samt Schlagschatten aus den Luftbildkacheln retuschieren.
Aufruf: erase_cars.py <arbeitsordner> <assets-ordner>  (Originale in <arbeitsordner>/orig)"""
import glob, json, os, sys
from concurrent.futures import ProcessPoolExecutor
import cv2, numpy as np
work, out = sys.argv[1:3]; C = np.array(json.load(open(work + '/yolo/erase.json'))['cars'])
def job(f):
    n = os.path.basename(f); h = n[0] == 'h'; i, j = map(int, n[2:-5].split('_')); im = cv2.imread(f); px = im.shape[0]; p = px / 288; x0, z0 = i * 256 - 16, j * 256 - 16
    q = C[(C[:, 0] > x0 - 6) & (C[:, 0] < x0 + 294) & (C[:, 1] > z0 - 6) & (C[:, 1] < z0 + 294)]
    if not len(q): return
    m = np.zeros((px, px), 'u1')
    for x, z, L, B, a in q:
        u = np.array([np.cos(a), np.sin(a)]) * (L / 2 + .3); v = np.array([-np.sin(a), np.cos(a)]) * (B / 2 + .28); c = np.array([[x - x0, z - z0]])
        r = np.array([u + v, u - v, -u - v, -u + v]) + c; hull = cv2.convexHull(((np.r_[r, r + [-.45, -1.0]]) * p).astype('f4'))      # Sonne stand im Suedosten
        cv2.fillConvexPoly(m, np.rint(hull).astype(int), 255)
    im = cv2.inpaint(im, m, 5, cv2.INPAINT_TELEA)
    # Korn zurueckgeben, damit die Stelle nicht glatt wirkt
    g = np.random.default_rng(i * 100 + j).normal(0, 5 if h else 2, im.shape[:2]).astype('f4'); s = cv2.GaussianBlur(m, (0, 0), 1.5).astype('f4') / 255; im = np.clip(im + (g * s)[..., None], 0, 255).astype('u1')
    cv2.imwrite(f'{out}/ortho/{n}', im, [cv2.IMWRITE_WEBP_QUALITY, 74 if h else 80])
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as e: list(e.map(job, sorted(glob.glob(work + '/orig/*.webp'))))
    print('ok', len(C))
