#!/usr/bin/env python3
"""Grundrisse der Haeuser aus starrkirch/src/fotohaus.js als starrkirch/src/umriss.js ausgeben.
Aufruf: umriss.py quellen/umrisse_osm.json  --  Aufbau: [[[[x,z],...], ["Strasse Nr",...], art], ...] in Weltkoordinaten (OpenStreetMap, ODbL)."""
import json, re, sys, pathlib
S = dict(Aa='Aarauerstrasse', Do='Dorfstrasse', Ju='Juchstrasse', Fl='Flurweg', Ba='Baumgartenstrasse', We='Weidstrasse', Ww='Weidweg', Wh='Walterhofstrasse', Ni='Niederamtstrasse',
         Na='Niederämterstrasse', Ki='Kirchrain', Bu='Bumelochstrasse', Ch='Chaletring', Wr='Winkelrain', Wa='Winkelackerstrasse', Un='Untere Schulstrasse', Ha='Hardstrasse', Gä='Gärtnerstrasse',
         Ei='Eichstrasse', Mh='Im Meierhof', Ho='Hofweg', Ws='Waldstrasse', Kr='Kreuzweg', Kn='Knoblauchweg', Wd='Waldheim', Sc='Schulstrasse')
src = pathlib.Path(__file__).parent.parent / 'starrkirch/src'
B = json.load(open(sys.argv[1], encoding='utf-8'))
def inside(P, x, z):
    c = False; j = len(P) - 1
    for i in range(len(P)):
        if (P[i][1] > z) != (P[j][1] > z) and x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]: c = not c
        j = i
    return c
keys = []
for w in re.findall(r"H\('([^']+)'", (src / 'fotohaus.js').read_text(encoding='utf-8')):
    st, *nr = w.split(' ')
    keys += [w] if st[0] == '@' else [st + ' ' + n for n in nr]
out, miss = {}, []
for k in dict.fromkeys(keys):
    if k[0] == '@': x, z = map(float, k[1:].split(',')); L = [b[0] for b in B if inside(b[0], x, z)]
    else: s, n = k.split(' '); L = [b[0] for b in B if S[s] + ' ' + n in b[1]]
    if not L: miss.append(k); continue
    out[k] = [[round(v * 10) for p in P for v in p] for P in L]
(src / 'umriss.js').write_text('// Erzeugt von tools/umriss.py. Grundrisse in Dezimetern (x, z), © OpenStreetMap-Mitwirkende (ODbL)\nexport const UM = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print(len(out), 'Adressen, ohne Grundriss:', miss)
