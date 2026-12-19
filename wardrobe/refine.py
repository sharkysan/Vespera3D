"""Apply the 4.2 fitting pass once to a fresh 4.1 asset directory.

Usage: python wardrobe/refine.py path/to/4.1/wardrobe/assets
Also accepts the output of prepare.py. Source topology stays local.
"""
from prepare import file, encode, A
from pathlib import Path
import gzip,numpy as np,struct,json,sys
def load(f):
 d=gzip.decompress((source/(f+'.gz')).read_bytes());n,i=struct.unpack('<II',d[:8])
 V=np.cumsum(np.frombuffer(d,'<i2',12*n,8).reshape(12,-1),1,dtype=np.int16).T.copy()
 F=np.cumsum(np.frombuffer(d,'<u4',i,8+24*n),dtype=np.uint32)
 if f=='classic':return V,F,np.frombuffer(d,'u1',n,8+24*n+4*i)
 R=(np.cumsum(np.frombuffer(d,'<u4',offset=8+24*n+4*i),dtype=np.uint32)+F[-1]).reshape(-1,2).astype(int)
 return V,F,R
source=Path(sys.argv[1]) if len(sys.argv)>1 else A
V,F,R=load('studio')
rig=json.loads((source/'studio.json').read_text())
K=np.repeat([v for _,v in rig['finishes']],np.diff([0]+[i for i,_ in rig['finishes']]))
def group(i):return slice(R[i-1,0] if i else 0,R[i,0])

assert 'studioFit' not in rig, 'Supply unrefined geometry'
rig['studioFit']=2
def smooth(v,a,b):
    t=np.clip((v-a)/(b-a),0,1)
    return t*t*(3-2*t)
def bell(x,c,w):
    return np.exp(-((x-c)/w)**2)
def normalise(n):
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1.e-12)
def normals(v,f):
    t=f.reshape(-1,3);a,b,c=v[t].transpose(1,0,2)
    m=np.cross(b-a,c-a);s=np.zeros_like(v)
    for index in t.T:np.add.at(s,index,m)
    return normalise(s)
def reshape(d,p,f):
    # Preserve imported split normals. Use the change in area normals.
    n=d[:,3:6]/32767
    a=normals(d[:,:3]/12,f);b=normals(p,f)
    n=normalise(n+(b-a)*np.sign((a*n).sum(1))[:,None])
    d[:,3:6]=np.rint(n*32767)
    d[:,:3]=np.rint(p*12)
def fit_head(p):
    # Shared scale about the bridge keeps both lids, lash strips, scalp,
    # headpieces and mask in registration. More space between jaw and collar.
    x,y,z=p.T
    return np.c_[x*.968,406+(y-421)*.956, 3+(z-3)*.97]
def sculpt(d,f,finish):
    p=d[:,:3]/12
    x,y,z=p.T;q=abs(x);front=smooth(z,42,86)
    # Soften hard planes from the template fit. Conserve the lips and sockets.
    w=bell(y,501,25)*smooth(q,24,48)*smooth(z,15,47)
    jaw=bell(y,489,25)*smooth(q,27,50)
    p[:,0]*=1-.075*jaw+.034*bell(y,519,11)*smooth(q,9,25)
    p[:,1]+=2.4*w-4.0*bell(y,460,21)*bell(x,0,24)*front-1.5*bell(y,491,17)*front
    p[:,2]+=front*(3.15*bell(y,523,10)*bell(x,0,24)+2.4*bell(y,448,18)*bell(q,39,19)
             +1.4*bell(y,495,9)*bell(x,0,22)-3.5*bell(y,452,16)*bell(x,0,13)
             -.9*bell(y,480,6)*bell(x,0,13)+1.65*bell(y,471,12)*bell(q,31,19))
    # Smooth the mandibular corner and the shadow under the chin, including
    # the hidden surface revealed when she looks up.
    t=f.reshape(-1,3);i=t.ravel();j=np.roll(t,1,axis=1).ravel()
    count=np.maximum(np.bincount(i,minlength=len(p)),1)
    weight=(.57*smooth(y,471,498)*np.maximum(smooth(q,28,43),smooth(y,503,518)))[:,None]
    for _ in range(10):
        centre=np.array([np.bincount(i,axis[j],minlength=len(p)) for axis in p.T]).T/count[:,None]
        p+=weight*(centre-p)
    reshape(d,fit_head(p),f)
    # Warm continuation of facial skin at the sides of the jaw, no stretched
    # projection from the edge of the photographic plate.
    cheek=(finish==0)&(d[:,8]==2160*9)
    fade=smooth(z,92,60)*smooth(y,419,447)
    # Remove the edge shadow of the portrait before the cheek turns away.
    d[cheek,10]=np.maximum(d[cheek,10],np.rint(32767*fade[cheek]))
    d[cheek,8]=np.rint((2126+q[cheek]*.88)*9)
    d[cheek,9]=np.rint((3357+.30*(y[cheek]-307))*9)
sculpt(V[group(0)],F[:R[0,1]],K[group(0)])
v2,f2,k2=load('classic');sculpt(v2,f2,k2)
for a in rig['lids']:
    delta=np.array(a).reshape(-1,4)
    delta[:,1:]=np.rint(delta[:,1:]*[.968,.956,.97])
    a[:]=delta.ravel().tolist()

for h in range(1,len(R)):
    g=group(h);d=V[g];k=K[g]
    p=d[:,:3]/12
    x,y,z=p.T;q=abs(x)
    if h in [1,2,3,15,23,24,25,26,35,38,45]:
        p=fit_head(p)
        if h==15:
            # Tuck the side locks back from the jaw and reduce the volume
            # of the original wave near the ears. Ease ends over the shoulder.
            side=smooth(y,341,443)*smooth(q,23,64)
            p[:,0]*=1-.087*smooth(q,76,122)*smooth(y,316,386)
            p[:,0]+=np.sign(x)*side*1.4
            p[:,2]-=side*smooth(z,-80,55)*(18+9*bell(y,498,57))
            p[:,1]+=smooth(y,425,620)*26
            p[:,2]+=smooth(y,512,617)*smooth(z,15,62)*20
            p[:,1]-=bell(x,0,56)*smooth(y,353,293)*6
        d[:,:3]=np.rint(p*12)
        continue
    # Cross-part deformation fields keep visible skin, the zipper and each
    # successive layer together. Absolute coordinates meet at the waist.
    collar=smooth(y,608,551)*smooth(q,126,52)
    p[:,0]*=1-.136*collar
    p[:,2]-=collar*(3.6+.076*z)
    upper=smooth(y,542,614)*smooth(y,821,642)*smooth(q,76,160)
    waist=bell(y,859,95)*smooth(q,172,114)
    p[:,0]*=1+.023*upper-.065*waist
    p[:,2]*=1-.034*waist
    # Smooth the flat row where interchangeable lowers meet the torso.
    if h in (7,8,9,10,19,20,31,32,34,41):
        w=bell(y,920,24)
        # Keep the shared edge exactly registered across pieces.
        p[:,0]*=1.+w*(.021*np.tanh((y-920)/7)-.006)
        p[:,2]*=1.+w*(.017*np.tanh((y-920)/7)-.005)
    if h==7:
        # Sculpt the sternocleidomastoid and clavicular ridge within the
        # neck envelope and small relief at the navel.
        p[:,2]+=smooth(z,14,48)*(1.7*bell(q,13+.39*(578-y),6)*bell(y,545,39)
            +2.1*bell(y,608-.18*q,6)*bell(q,54,35)-1.5*bell(x,0,14)*bell(y,594,11))
    if h in [7,8,19,31,32]:
        # Common chart for all exposed torsos and the top of each hip.
        # The lower panels and legs use garment textures on joined
        # geometry. Only change the secondary UVs above the waistband.
        if h!=7:
            ids=(k==0)&(y<965)
            d[ids,8]=np.rint(9*(2788+1.40*x[ids]))
            d[ids,9]=np.rint(9*(2912+.515*(y[ids]-460) - 17*smooth(z[ids],42,-16)))
            d[ids,10]=np.rint(32767*smooth(y[ids],957,931))
        ids=(k==0)&(h==7)
        d[ids,6]=np.rint(9*(2788+1.40*x[ids]))
        d[ids,8]=np.rint(9*(3350+1.4*x[ids]))
        d[ids,7]=d[ids,9]=np.rint(9*(2912+.515*(y[ids]-460)))
        d[ids,10]=np.rint(32767*smooth(z[ids],34,-26))
        d[ids,11]=0
        p[:,2]-=smooth(z,72,92)*5.7*bell(x,0,5)*bell(y,911,7)
    if h in (6,29,30,40):
        for lo,hi,part in rig['sections']:
            if lo<g.start or hi>g.stop or part!='arm':continue
            r=slice(lo-g.start,hi-g.start)
            # Continuous diffuse wrist and sleeve underside. Only displace
            # the forearm-side surface at its overlap with the palm.
            u,v,t=x[r],y[r],z[r]
            b=bell(v,1091,14)*smooth(v,1107,1098)
            u-=(u-np.sign(u)*206)*.126*b
            # Blend cuff and palm profiles using the narrower wrist radius.
            q0=np.sign(u)
            u-=q0*(1.72*bell(v,1069,25)+2.15*bell(v,1092,6))
            t-=1.94*bell(v,1089,8)
            v+=2.2*bell(v,1092,9)
            t-=(t-18)*.145*b
            skin=(k[r]==0)
            d[r][skin,6]=np.rint(9*(2524+(abs(u[skin])-104)*.45))
            d[r][skin,7]=np.rint(9*(2918+.50*(v[skin]-585)))
            d[r][skin,8:10]=d[r][skin,6:8]
            d[r][skin,10:]=0
    # Taper the forearms. Change the relaxed finger arc in local hand space.
    for lo,hi,part in rig['sections']:
        if lo<g.start or hi>g.stop:continue
        s=slice(lo-g.start,hi-g.start);u,v,t=x[s],y[s],z[s]
        if part=='arm':
            w=bell(v,904,99)*.12
            u-=(u-np.sign(u)*(179+.14*(v-904)))*w
            t-=(t+28-.3*(v-904))*w
        if part in ['Pinky','Ring','Middle','Index','Thumb']:
            j=['Pinky','Ring','Middle','Index','Thumb'].index(part)
            bend=smooth(v,1140 if j<4 else 1111,1220 if j<4 else 1178)
            if h in (6,40) and k[s.start]==0:
                d[s,6]=np.rint(9*(2524+(abs(u)-104)*.45))
                d[s,7]=np.rint(9*(2918+.50*(v-585)))
                d[s,8:10]=d[s,6:8]
                d[s,10:]=0
            u-=np.sign(u)*bend*[8,6,4,1,-1][j]
            t+=bend*[-8,-5,-2,2,4][j]
    # Slightly longer legs and less volume near the upper thighs.
    l=smooth(y,1190,1340)*smooth(y,1700,1430)
    p[:,0]-=.055*l*(x-np.sign(x)*94)
    p[:,2]*=1-.04*l
    p[:,1]+=30*smooth(y,1228,1738)
    if h in (7,8,19,31,32,40,29,30):
        reshape(d,p,F[R[h-1,1]:R[h,1]]-g.start)
    else:d[:,:3]=np.rint(p*12)
# The slider rides the resculpted collar and tapers toward the waist.
for i,z in enumerate(rig['zipDepth']):
    y=533+i
    rig['zipDepth'][i]=round((z-smooth(y,608,551)*(3.6+.076*z))*(1-.034*bell(y,859,95)),4)
# Independent, tapered filaments. The geometry goes into the hair batch
# and so follows wig cutting, dye, wind simulation and portable exports.
def filaments():
    rng=np.random.default_rng(42)
    parts=[];tris=[];offset=0
    from scipy.interpolate import CubicSpline
    for s in (-1,1):
        guides=[
          (13,[(19,312,91),(40,342,89),(54,388,83),(54,422,77),(62,467,75),(73,509,58)]),
          (12,[(32,311,88),(56,354,77),(63,415,68),(70,452,60),(68,505,56),(79,548,43)]),
          (13,[(4,292,83),(51,322,88),(72,395,74),(87,479,55),(84,529,68),(103,598,62)]),
          (12,[(22,277,48),(75,315,55),(94,376,62),(97,432,65),(88,492,70),(96,547,66),(76,627,90)]),
          (11,[(5,273,22),(60,294,61),(96,357,57),(106,424,55),(116,495,41),(108,555,60),(86,633,83)]),
          (12,[(8,269,-5),(81,303,27),(105,367,30),(117,430,33),(121,505,30),(112,565,35),(117,604,27)]),
          (15,[(10,271,-3),(89,307,-12),(111,378,-7),(117,422,2),(125,460,16),(122,515,21),(136,575,7),(117,623,46)]),
          (15,[(10,273,-34),(83,320,-76),(107,395,-76),(121,461,-51),(111,512,-60),(138,575,-59),(122,636,-41)]),
          (15,[(0,266,-11),(45,308,-95),(56,365,-128),(56,430,-137),(63,490,-126),(66,562,-140),(71,625,-113)])]
        for gi,(count,nodes) in enumerate(guides):
            if gi<3: count=[5,5,6][gi]
            for idx in range(count):
                n=34
                t=np.linspace(0,1,n)
                pts=np.array(nodes,dtype=float)
                pts+=rng.normal(0,[2.3,4.,2.6],pts.shape)
                pts[-1]+=rng.normal(0,[5.,18,6])
                if gi<5:
                    pts[:,2]-=np.interp(pts[:,1],[320,423,510,635],[0,6,14,36])
                    pts[:,0]+=np.interp(pts[:,1],[320,445,533],[0,2,8])
                pts[:2,1]+=12
                if gi in [3,4,5,6]:pts[:,0]-=12*smooth(pts[:,1],325,450)
                if gi<5:pts[:,2]-=13*smooth(pts[:,1],414,571)
                if gi in [3,4,5,6]:
                    pts[:,0]-=10*smooth(pts[:,1],312,407)
                    pts[:,2]-=22*smooth(pts[:,1],330,430)
                pts[:,0]*=s
                p=CubicSpline(np.linspace(0,1,len(pts)),pts)(t)
                axis=normalise(np.gradient(p,axis=0))
                nrm=normalise(np.cross(axis,[s,0,rng.uniform(-.8,.8)]))
                width=rng.uniform(.18,.54)*(.07+np.sin(np.pi*t)**.42)*(1-.77*t**4)
                a=np.stack((p-.5*nrm*width[:,None],p+.5*nrm*width[:,None]),axis=1).reshape(-1,3)
                light=rng.choice([17,23,29,34,39,42])
                normal=normalise(p*[1,0,1]+[0,0,15])
                uv=np.tile([1739+light,3392],(2*n,1))
                parts.append(np.c_[a*12,np.repeat(normal,2,axis=0)*32767,uv*9,uv*9,np.zeros_like(uv)])
                u=offset+np.arange(n-1)*2
                tris.append(np.stack([u,u+1,u+2,u+1,u+3,u+2],axis=1).ravel())
                offset+=2*n
                # Dense, softly curved ribbons beneath the fine outer hairs
                # make the hairline coherent even on low-DPI phones.
                if gi>4: continue
                if idx<3 and gi<3:
                    pts[:,0]+=s*(6.5-idx*1.0)
                    pts[:,2]-=2
                    p=CubicSpline(np.linspace(0,1,len(pts)),pts)(t)
                    width=(.81+.91*idx)*(.06+np.sin(np.pi*t)**.65)*(1-t**4)
                    lateral=normalise(np.cross(normal,axis))
                    a=np.stack([p+lateral*width[:,None]*k+normal*width[:,None]*(1-k*k)*.42 for k in [-1,0,1]],axis=1).reshape(-1,3)
                    uv=np.tile([[1756,3380],[1770,3380],[1753,3380]],(n,1))
                    parts.append(np.c_[a*12,np.repeat(normal,3,axis=0)*32767,uv*9,uv*9,np.zeros_like(uv)])
                    for k in [0,1]:
                        u=offset+np.arange(n-1)*3+k
                        tris.append(np.stack([u,u+1,u+3,u+1,u+4,u+3],axis=1).ravel())
                    offset+=3*n
    return np.rint(np.vstack(parts)).astype('i2'),np.concatenate(tris)
v,f=filaments();a,b=R[15].copy()
V=np.vstack((V[:a],v,V[a:]));K=np.r_[K[:a],np.full(len(v),4),K[a:]]
F=np.r_[F[:b],f+a,F[b:]+len(v)];R[15:]+=[len(v),len(f)]
for r in rig['sections']:
    if r[0]>=a:r[0]+=len(v);r[1]+=len(v)
# Optional editorial separates. The knit follows a radial envelope measured
# directly on the fitted torso, including the collar. Keep the sleeve roots
# inside the bodice while the outer cap inherits arm rotation.
from prepare import Surface
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import map_coordinates, gaussian_filter
from math import pi
from numpy import sin,cos
def append_part(v,f,k):
    global V,K,F,R
    F=np.r_[F,np.ravel(f)+len(V)]
    V=np.vstack((V,v));K=np.r_[K,k]
    R=np.vstack((R,[len(V),len(F)]))
def knit():
    s=Surface()
    x,y,z=V[group(7),:3].T/12
    a=np.arctan2(x,z);radius=np.hypot(x,z)
    uv=np.c_[np.r_[a-2*pi,a,a+2*pi]*97,np.tile(y,3)]
    ang,level=np.meshgrid(np.linspace(-pi,pi,449),np.arange(508,859))
    table=LinearNDInterpolator(uv,np.tile(radius,3))(ang*97,level)
    assert np.isfinite(table).all()
    table=gaussian_filter(table,(1.45,1.85))
    def bodice(u,t):
        a=2*pi*(u-.5)
        h=529+t*279+2*t**7*sin(7*a)
        # Shallow folds gather at the side seam and under the sleeve.
        r=map_coordinates(table,[h-508,u*448],order=1,mode='nearest')+5.7
        r+=1.7*bell(h,551,20)*sin(.385*h+cos(2*a))
        r+=2.40*bell(h,789,29)*sin(.294*h-2.72*sin(2*a)+cos(5*a))
        r+=1.68*bell(h,699,61)*bell(abs(a),1.04,.41)*sin(.22*h-7.7*abs(a))
        r+=.81*bell(h,725,42)*sin(.25*h+.7*sin(3*a))
        r+=1.3*bell(h,803,3)+1.7*bell(h,534,3)
        x=r*sin(a);z=r*cos(a)
        z+=11*bell(x,0,36)*bell(h,738,51)*smooth(z,40,98)
        return x,h,z
    s.patch(bodice,148,110,7,0)
    arm=len(s.v)
    for d in [-1,1]:
        def cap(u,t):
            a=2*pi*u
            h=578+109*t-8*sin(a)*t
            r=(54-4*t+1.15*sin(25*t+2*a)*t)*sin(np.minimum(1.,t*1.91)*pi/2)**.60
            return d*(135+33*t+r*sin(a)),h,-34+(r*1.18)*cos(a)
        s.patch(cap,64,35,7,0)
    v,f,k=s.array()
    x,y,z=v[:,:3].T/12
    tex=np.c_[1366+92*sin(np.arctan2(x,z)),2758+(y-526)*1.10]
    v[:,6:8]=v[:,8:10]=np.rint(tex*9)
    rig['sections'].append([len(V)+arm,len(V)+len(v),'arm'])
    append_part(v,f,k)
def print_skirt():
    s=Surface()
    def body(u,t):
        a=2*pi*(u-.5)
        y=940-7*cos(a)**2+t*(207+9*cos(a)**2+3*sin(2*a))
        rx=np.interp(y,[923,951,991,1040,1087,1145],[137,148,163,175,179,180])
        rz=np.interp(y,[923,951,991,1040,1087,1145],[118,127,133,141,146,148])
        # Bias tension across the hips, twin stitching at the hem.
        fold=2.24*sin(37*t+3.75*sin(a+.45))*bell(t,.38,.31)+1.38*cos(43*t-4*sin(2*a))*t
        fold+=1.2*bell(t,.95,.013)+2.1*bell(t,.08,.015)
        return (rx+fold)*sin(a),y,(rz+fold)*cos(a)-11
    s.patch(body,146,65,7,0)
    v,f,k=s.array()
    u,t=np.meshgrid(np.linspace(0,1,147),np.linspace(0,1,66))
    v[:,6:8]=v[:,8:10]=np.rint(np.c_[1270+1218*u.ravel(),3124+180*t.ravel()]*9)
    # The fitted shorts and upper legs stay underneath the moving skirt.
    from looks import seams
    lo,begin=R[8];hi,end=R[9]
    tri=(F[begin:end]-lo).reshape(-1,3)
    tri=tri[((tri<9945)|(tri>=10176)).all(1)]
    d,tri=seams(V[lo:hi].copy(),tri,lambda x,y,z:y-1107)
    cover=d[tri,1].mean(1)<1107*12
    u,ids=np.unique((tri+len(d)*cover[:,None]).ravel(),return_inverse=True)
    b=np.rint(d[u%len(d)]).astype('i2')
    b[:,6:10]=np.array([2215,3390,2215,3390])*9;b[:,10:]=0
    b[u>=len(d),6:10]=np.array([1340,2887,1340,2887])*9
    x,y,z=b[:,:3].T/12;seam=y<969
    b[seam,8]=np.rint(9*(2788+1.4*x[seam]))
    b[seam,9]=np.rint(9*(2912+.515*(y[seam]-460)-17*smooth(z[seam],42,-16)))
    b[seam,10]=np.rint(32767*smooth(y[seam],962,946))
    # Clearance above the hem, easing back to the natural leg below it.
    ease=smooth(y,960,1110)*smooth(y,1160,1130)
    b[:,0]=np.rint(12*(x-.128*ease*(x-np.sign(x)*77)))
    b[:,2]=np.rint(12*(z-.14*ease*(z+12)))
    # The skirt follows the hip while the upper leg is free to bend.
    append_part(np.vstack((v,b)),np.r_[f.ravel(),ids.ravel()+len(v)],np.r_[k,np.where(u>=len(d),7,0)])
knit()
print_skirt()
# The upper arm is underneath the fitted sleeve. Exclude the covered
# faces from the draw and GLB buffers, while retaining the same finger rig.
g=group(40)
lo,hi=R[39,1],R[40,1]
tri=F[lo:hi].reshape(-1,3)
tri=tri[V[tri,1].max(1)>653*12]
used,indices=np.unique(tri.ravel(),return_inverse=True)
for i,j,part in list(rig['sections']):
    if i<g.start or j>g.stop: continue
    a,b=np.searchsorted(used,[i,j])
    if a<b:rig['sections'].append([int(a+len(V)),int(b+len(V)),part])
append_part(V[used],indices,K[used])
rig['groups']=len(R)

rig['finishes']=[[int(i),int(K[i-1])] for i in np.r_[np.where(K[1:]!=K[:-1])[0]+1,len(V)]]
file('studio.gz',struct.pack('<II',len(V),len(F))+encode(V,np.r_[F,R.ravel()]))
file('classic.gz',struct.pack('<II',len(v2),len(f2))+encode(v2,f2)+k2.astype('u1').tobytes())
(A/'studio.json').write_text(json.dumps(rig,separators=(',',':')))
