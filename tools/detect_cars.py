#!/usr/bin/env python3
"""Fahrzeuge im Luftbild finden (nur Hilfsmittel, wird nicht ausgeliefert).
Modell: yolo11m-obb (Ultralytics, trainiert auf DOTA). Aufruf: detect_cars.py <modell.pt> <assets-ordner> <ziel.json>"""
import json, sys
import numpy as np
from PIL import Image
from ultralytics import YOLO
m, A, P = YOLO(sys.argv[1]), sys.argv[2], 2048 / 288; out = []
for i, j in json.load(open(A + '/world.json'))['hi']:
    im = Image.open(f'{A}/ortho/h_{i}_{j}.webp').convert('RGB')
    for oy in (0, 717, 1434):
        for ox in (0, 717, 1434):
            c = np.asarray(im.crop((ox, oy, min(2048, ox + 800), min(2048, oy + 800))))[:, :, ::-1].copy()
            r = m.predict(c, imgsz=1280, conf=.2, verbose=False)[0].obb
            for b, s, k in zip(r.xywhr.tolist(), r.conf.tolist(), r.cls.tolist()):
                x, y, w, h, a = b
                if w < h: w, h, a = h, w, a + np.pi / 2
                out.append([i, j, i * 256 - 16 + (x + ox) / P, j * 256 - 16 + (y + oy) / P, w / P, h / P, a, s, m.names[int(k)]])
out.sort(key=lambda o: -o[7]); keep = []
for o in out:
    if all((o[2] - k[2]) ** 2 + (o[3] - k[3]) ** 2 > 1.7 for k in keep): keep.append(o)
json.dump(keep, open(sys.argv[3], 'w')); print(len(keep))
