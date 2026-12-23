# pyarrow variant (no duckdb extensions needed)
import pyarrow.fs as fs, pyarrow.dataset as ds, pyarrow.compute as pc, pyarrow.parquet as pq, time, os
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY')) 
R='overturemaps-us-west-2/release/2026-12-16.0/'
W,Sx,E,N=7.900,47.325,7.945,47.360
for th,ty in [('divisions','division_area'),('buildings','building'),('transportation','segment'),('base','land_use'),('base','land_cover'),('base','land'),('base','water'),('base','infrastructure'),('places','place'),('addresses','address')]:
    t=time.time()
    try:
        d=ds.dataset(R+f'theme={th}/type={ty}/',filesystem=s3,format='parquet')
        f=(pc.field('bbox','xmin')<E)&(pc.field('bbox','xmax')>W)&(pc.field('bbox','ymin')<N)&(pc.field('bbox','ymax')>Sx)
        tb=d.to_table(filter=f); pq.write_table(tb,f'geo/{ty}.parquet'); print(ty,tb.num_rows,round(time.time()-t),flush=True)
    except Exception as e: print(ty,'ERR',str(e)[:300],flush=True)
