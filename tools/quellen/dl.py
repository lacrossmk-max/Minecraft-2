import json,urllib.request,re
from concurrent.futures import ThreadPoolExecutor
jobs=[]
for c,pat in [('swissalti3d',r'_0\.5_.*tif$'),('swisssurface3d-raster',r'_0\.5_.*tif$'),('swissimage-dop10',r'_2_.*tif$')]:
    u=f'https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.{c}/items?bbox=7.9155,47.3325,7.9350,47.3575&limit=100'
    best={}
    while u:
        j=json.load(urllib.request.urlopen(u))
        for f in j['features']:
            t=f['id'].split('_')[-1]
            if t[:4] in('2636','2637') and f['id']>best.get(t,('',))[0]:
                for k,a in f['assets'].items():
                    if re.search(pat,k): best[t]=(f['id'],a['href'])
                    
        u=next((l['href'] for l in j.get('links',[]) if l['rel']=='next'),None)
    for t,(i,h) in sorted(best.items()): print(c,t,h.split('/')[-1]); jobs.append((h,f'geo/{c}_{t}.tif'))
def g(x): urllib.request.urlretrieve(*x)
list(ThreadPoolExecutor(6).map(g,jobs))
