import json,os,sys
B=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','quellen','umrisse_osm.json'),encoding='utf-8'))
def d(p,P):
    m=1e9;c=False;j=len(P)-1
    for i in range(len(P)):
        a,b=P[j],P[i];dx,dz=b[0]-a[0],b[1]-a[1];t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/((dx*dx+dz*dz) or 1)));m=min(m,((a[0]+dx*t-p[0])**2+(a[1]+dz*t-p[1])**2)**.5)
        if (b[1]>p[1])!=(a[1]>p[1]) and p[0]<(a[0]-b[0])*(p[1]-b[1])/(a[1]-b[1])+b[0]: c=not c
        j=i
    return -m if c else m
for q in sys.argv[1:]:
    p=list(map(float,q.split(',')));r=sorted((d(p,b[0]),i) for i,b in enumerate(B))[:2]
    print(q,' | '.join(f"{x:.1f} {'/'.join(sorted(set(B[i][1]))) or '-'} [{min(a[0] for a in B[i][0]):.0f}-{max(a[0] for a in B[i][0]):.0f},{min(a[1] for a in B[i][0]):.0f}-{max(a[1] for a in B[i][0]):.0f}]" for x,i in r))
