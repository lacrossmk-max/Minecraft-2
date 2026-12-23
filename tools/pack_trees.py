#!/usr/bin/env python3
"""Baummodelle (mit @dgreenheck/ez-tree erzeugt, MIT) und Texturen packen.
Aufruf: pack_trees.py <trees.json> <ez-tree-ordner> <assets-ordner>"""
import gzip, json, os, sys
import numpy as np
from PIL import Image
src, ez, out = sys.argv[1:4]
J = json.load(open(src)); meta = {}; blob = b''
for k, t in J.items():
    H = max(np.array(t['l']['p']).reshape(-1, 3)[:, 1].max(), 1); m = {}
    for part in 'bl':
        g = t[part]; p = np.array(g['p']).reshape(-1, 3) / H; n = np.array(g['n']); u = np.array(g['u'])
        # Stamm bis unter den Boden verlaengern, damit er am Hang nicht schwebt
        if part == 'b': p[p[:, 1] < 0.004, 1] = -0.05
        a = [np.rint(p * 16000).astype('<i2'), np.rint(u * 1024).clip(-32768, 32767).astype('<i2'), np.rint(n * 127).astype('i1'), np.array(g['i']).astype('<u4')]
        m[part] = dict(o=len(blob), v=len(p), i=len(g['i']))
        for x in a:
            blob += x.tobytes(); blob += b'\0' * (-len(blob) % 4)
    m['leaf'], m['bark'] = t['opt']['leaf'], t['opt']['bark']; meta[k] = m
open(f'{out}/treemodels.bin', 'wb').write(gzip.compress(blob, 9, mtime=0)); json.dump(meta, open(f'{out}/treemodels.json', 'w'))
os.makedirs(f'{out}/tex', exist_ok=True); A = f'{ez}/src/lib/assets'
for l in ('ash', 'aspen', 'oak', 'pine'): Image.open(f'{A}/leaves/{l}_color.png').convert('RGBA').resize((512, 512), 3).save(f'{out}/tex/leaf_{l}.webp', quality=85)
for l in ('birch', 'oak', 'pine'): Image.open(f'{A}/bark/{l}_color_1k.jpg').convert('RGB').resize((512, 512), 3).save(f'{out}/tex/bark_{l}.webp', quality=80)
P = f'{ez}/src/app/public'
Image.open(f'{P}/grass.jpg').convert('RGB').resize((1024, 1024), 3).save(f'{out}/tex/grass.webp', quality=80)
Image.open(f'{P}/dirt_color.jpg').convert('RGB').resize((1024, 1024), 3).save(f'{out}/tex/dirt.webp', quality=80)
Image.open(f'{P}/dirt_normal.jpg').convert('RGB').resize((512, 512), 3).save(f'{out}/tex/dirt_n.webp', quality=85)
# Uebersichtsbild (1 m) fuer Karte und Grasfarbe
o = Image.new('RGB', (1536, 3072))
for i in range(6):
    for j in range(12): o.paste(Image.open(f'{out}/ortho/l_{i}_{j}.webp').crop((32, 32, 544, 544)).resize((256, 256), 3), (i * 256, j * 256))
o.save(f'{out}/overview.webp', quality=80)
print(len(blob) / 1e6, meta)
