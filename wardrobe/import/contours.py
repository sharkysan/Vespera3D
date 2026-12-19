"""Restore continuity at the interchangeable garment junctions of the 4.5 rig.
Pass an unmodified 4.5 studio.gz as the first argument. Topology, chart indices,
material ranges, zipper and facial buffers remain unchanged.
"""
from pathlib import Path
import gzip, struct, json, sys
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter1d as blur
from scipy.spatial import cKDTree

assets=Path(__file__).resolve().parents[1]/'assets'
raw=gzip.decompress(Path(sys.argv[1]).read_bytes())
nv,nt=struct.unpack_from('<II',raw)
v=np.cumsum(np.frombuffer(raw,'<i2',12*nv,8).reshape(12,-1),1,dtype=np.int16).T.copy()
ranges=np.cumsum(np.frombuffer(raw,'<u4',offset=8+24*nv+4*nt),dtype=np.uint32)
ranges=(ranges+np.frombuffer(raw,'<u4',nt,8+24*nv).sum(dtype=np.uint32)).reshape(-1,2).astype(int)
rig=json.loads((assets/'studio.json').read_text())
kinds=np.repeat([k for _,k in rig['finishes']],np.diff([0]+[i for i,_ in rig['finishes']]))
assert ranges.shape==(50,2) and ranges[-1,0]==nv
def part(i):return slice(ranges[i-1,0],ranges[i,0])
def norm(vec):return vec/np.maximum(1e-8,np.linalg.norm(vec,axis=-1,keepdims=True))
def ramp(y,a,b):
    t=np.clip((y-a)/(b-a),0,1)
    return t*t*(3-2*t)
def bell(t,w):return np.exp(-np.square(t/w))
def put(d,idx,p,n,w):
    w=np.asarray(w).reshape(-1,1)
    d[idx,:3]=np.rint(d[idx,:3]*(1-w)+12*p*w)
    d[idx,3:6]=np.rint(32767*norm(d[idx,3:6]/32767*(1-w)+norm(n)*w))

# Match the original section shapes on either side. At the old separation
# for legwear both parts used to taper in at once, forming a deep groove.
def tube(rows):
    a=np.array(rows,float)
    return CubicSpline(a[:,0],a[:,1:],bc_type='natural')
thigh=tube([
    # y, medial/lateral limits, posterior/anterior limits
    [1050,4,160,-122,93],[1080,4,165,-125,98],[1110,5.6,168.6,-120,102],
    [1130,7.8,170.1,-110,104.2],[1160,12,168.8,-97,105.5],
    [1200,17.8,163.7,-87.2,104.8],[1240,23.7,156.5,-80.4,102.4],
    [1280,30.5,150.4,-72.5,97.6],[1320,34.4,145.6,-62.6,91.3],
    [1360,37.8,141.8,-54.8,87.4],[1386,39.3,142,-53,80.2],
    [1410,42.2,143.5,-55,71.4],[1432,45.8,145.6,-60,62.8],
    [1452,47.9,148,-66,58],[1480,46,150.5,-74,56],
    [1510,42.8,152,-82.3,55.7],[1540,42,153,-89,52.5],[1590,45,154,-89,48]])
def coords(y,a,offset=0):
    l,r,b,f=thigh(y).T
    u=np.sin(a);t=np.cos(a)
    # Medial quadriceps, kneecap and a soft tibial crest. The back of the
    # calf fills out below the knee instead of starting at the boot cuff.
    lobe=2.7*bell(y-1347,43)*np.maximum(.63*t-.777*u,0)**7
    lobe+=2.55*bell(y-1402,23)*np.maximum(t,0)**11
    lobe-=1.85*bell(y-1414,21)*np.maximum(-t,0)**5
    lobe+=1.62*bell(y-1519,61)*np.maximum(.98*t+.18*u,0)**13
    lobe+=offset
    return np.column_stack(((r+l)/2+u*((r-l)/2+lobe),y,(b+f)/2+t*((f-b)/2+lobe)))
def shape(p,w,offset=0):
    x,y,z=p.T
    l,r,b,f=thigh(y).T
    a=np.arctan2((2*abs(x)-l-r)/(r-l),(2*z-f-b)/(f-b))
    side=np.column_stack((np.sign(x),np.ones((len(p),2))))
    target=coords(y,a,offset)
    n=np.cross(coords(y,a+.002)-coords(y,a-.002),coords(y+.1,a)-coords(y-.1,a))
    return target*side,n*side,w

# Find the rows from the base mesh on every re-cut garment, including new
# vertices at UV splits. Do not flatten chains, overskirts or metalwork.
def tree(points):
    p=points[:,:3].copy()/12
    p[:,0]=abs(p[:,0])
    return cKDTree(p)
hi=tree(v[part(9)][-1085:])
lo=tree(v[part(33)][5310:6885])
shin=tree(v[part(33)][7229:10388])
upper=[8,9,10,19,20,31,32,34,41,47]
lower=[11,12,13,33,36,37,42,43,44]
for g in upper+lower:
    d=v[part(g)];p=d[:,:3]/12; k=kinds[part(g)]
    q=p.copy();q[:,0]=abs(q[:,0])
    y=q[:,1]
    bare=g in (33,44)
    dist=(hi if g in upper else lo).query(q)[0]
    select=(dist<(12.5 if g in [8,11] else 5.7))&(y>1077)&(y<(1523 if bare else 1320))
    if g in [8,11]:select&=k==0
    if g==47:select[:9702]=False
    if bare:select&=(k==0)&(dist<=shin.query(q)[0])
    h=y[select]
    w=ramp(h,1077,1148)*ramp(h,1523 if bare else 1320,1492 if bare else 1255)
    put(d,select,*shape(p[select],w,-3*ramp(h,1462,1500)))
    if bare:
        select=(~select)&(k==0)&(y>=1464)&(y<1550)&(shin.query(q)[0]<5.6)
        h=y[select]
        put(d,select,*shape(p[select],ramp(h,1550,1490),-.45+.84*ramp(h,1465,1477)))

# Waistline. Blend one gently curved abdominal envelope into the two
# differently parameterised charts. Keep the navel and sternum relief.
body=tube([[850,97,-80,90],[872,98.2,-80,88.5],[895,105.2,-82.7,91],
           [920,117.4,-91,99.7],[944,132.2,-103,106.6],[968,143.4,-115.4,108.1],
           [990,149,-122,103],[1015,153,-129,99],[1045,159,-135,94]])
def belly(y,a):
    r,b,f=body(y).T
    x=r*np.sin(a);t=np.cos(a)
    z=(f+b)/2+(f-b)/2*t
    z+=np.maximum(t,0)*(1.1*bell(abs(x)-33,21)*bell(y-890,57)
        -5.35*bell(x,5)*bell(y-911,7)-1.18*bell(x,10)*bell(y-882,37))
    return np.column_stack((x,y,z))
for g in [7]+upper:
    d=v[part(g)]; p=d[:,:3]/12; k=kinds[part(g)];x,y,z=p.T
    sel=(y>858)&(y<966)&(k==0)
    if g in (9,10,20,34,41):sel=(y>=920)&(y<943)&(np.abs(x)<126)&(np.hypot(x/117,z/97)<1.09)
    if g==47:sel[:9702]=False
    h=y[sel]; r,b,f=body(h).T
    a=np.arctan2(x[sel]/r,(2*z[sel]-f-b)/(f-b))
    n=np.cross(belly(h,a+.002)-belly(h,a-.002),belly(h+.1,a)-belly(h-.1,a))
    w=ramp(h,858,907)*ramp(h,966 if g in [7,31,32] else 943,923)
    put(d,sel,belly(h,a),n,w)

# The shirt was given two separate high frequency displacement passes.
# Relax the gathered fabric along its warp, retaining the edge stitching.
def grid(d,ncol,sigma,weight,arm=False):
    grid=d.reshape(-1,ncol,12)
    p=grid[:,:,:3]/12
    y=p[:,:,1]
    q=blur(p,sigma,axis=0,mode='nearest')
    q[:,:,1]=y
    if arm:
        # Round out deltoid contours and soften the abrupt elbow pinch.
        s=np.sign(p[:,:,0])
        q[:,:,0]+=s*(1.4*bell(y-756,38)-1.6*bell(y-657,30))
        q[:,:,2]+=.95*bell(y-793,55)
    new=p+weight(y)[:,:,None]*(q-p)
    n=np.cross(np.gradient(new,axis=1),np.gradient(new,axis=0))
    old=grid[:,:,3:6]/32767
    n*=np.sign(np.sum(n*old,axis=2,keepdims=True))
    n[:,0]=n[:,-1]=.5*(n[:,0]+n[:,-1])
    idx=weight(y)>1e-6
    put(grid,idx,new[idx],n[idx],np.ones(idx.sum()))
grid(v[part(46)][:149*111],149,2.15,lambda y:.71*ramp(y,545,600)*ramp(y,806,788))
for g in [6,29,30,40,48]:
    a=part(g)
    for start,end,tag in rig['sections']:
        if start<a.start or end>a.stop or tag!='arm':continue
        # On one side the wrist insert and upper arm share a rig section.
        rows=69 if g==48 else 77
        if end-start not in (rows*33,rows*33+328):continue
        sleeve=v[end-rows*33:end]
        assert sleeve[0,1]<660*12 and sleeve[-1,1]>1090*12
        grid(sleeve,33,2.7,lambda y:.89*ramp(y,602,656)*ramp(y,1053,995),True)
        # The palm and arm used to overlap almost exactly. Tuck the
        # internal end of the forearm into the palm to avoid a hard lip.
        x,y,z=sleeve[:,:3].T/12
        w=ramp(y,1078,1099)
        sleeve[:,0]=np.rint(12*(x-.11*w*(x-205*np.sign(x))))
        sleeve[:,2]=np.rint(12*(z-.11*w*(z-21)))
    d=v[a]
    x,y,z=d[:,:3].T/12
    internal=(kinds[a]==3)&(y>1096)&(y<1104)&(abs(x)>176)
    d[internal,0]=np.rint(12*(np.sign(x[internal])*205+.57*(x[internal]-np.sign(x[internal])*205)))
    d[internal,2]=np.rint(12*(21+.57*(z[internal]-21)))

# Topology and relative offsets must survive the bake byte for byte.
out=raw[:8]+np.diff(v.T,axis=1,prepend=0).astype('<i2').tobytes()+raw[8+24*nv:]
assert len(out)==len(raw)
(assets/'studio.gz').write_bytes(gzip.compress(out,6,mtime=0))
print('Baked',nv,'vertices and retained',nt//3,'triangles in',len(ranges),'groups.')
