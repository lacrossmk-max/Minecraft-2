# CityGML -> npz mit Dach-/Wanddreiecken im Gebiet
import re,sys,numpy as np
E0,N1=2636000,1245350
t=sys.argv[1]; f=open(f'gml/{t}/swissBUILDINGS3D_3-0_1088-{t}.gml',encoding='utf8')
B=[];kind=art=None;cur=None;n=0
for line in f:
    if '<bldg:Building ' in line: cur=[[],[],None]
    elif '<bldg:RoofSurface' in line: kind=0
    elif '<bldg:WallSurface' in line: kind=1
    elif '<bldg:GroundSurface' in line: kind=2
    elif 'name="OBJEKTART"' in line: art=True
    elif art is True and '<gen:value>' in line: cur[2]=line.split('>')[1].split('<')[0]; art=None
    elif '<gml:posList>' in line and kind in(0,1) and cur is not None:
        v=np.array(line.split('>')[1].split('<')[0].split(),float).reshape(-1,3)
        if len(v)==4: cur[kind].append(v[:3])
        else: n+=1
    elif '</bldg:Building>' in line:
        a=cur[0]+cur[1]
        if a:
            p=np.array(a); c=p.reshape(-1,3).mean(0)
            if 0<=c[0]-E0<1536 and 0<=N1-c[1]<3072:
                p=np.stack([p[...,0]-E0,p[...,2]-370,N1-p[...,1]],-1)
                B.append((p,len(cur[0]),cur[2]))
        cur=None;kind=None
print(t,len(B),'nontri',n,sum(len(b[0]) for b in B)); from collections import Counter; print(Counter(b[2] for b in B))
np.savez(f'geo/b{t}.npz',tri=np.concatenate([b[0] for b in B]).astype('f4'),nt=[len(b[0]) for b in B],nr=[b[1] for b in B],art=[b[2] for b in B])
