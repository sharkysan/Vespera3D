"""Apply the 4.3 mesh pass once to the assets produced by refine.py."""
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
from scipy.interpolate import RectBivariateSpline, CubicSpline
from scipy.ndimage import gaussian_filter
from numpy import sin,cos,pi
from PIL import Image
assert rig.get('studioFit')==2
rig['studioFit']=3
v2,f2,k2=load('classic')

# A smaller repeating tangent perturbation tile leaves room for the strand mesh.
rng=np.random.default_rng(3109)
h=gaussian_filter(rng.standard_normal((256,256)),.57,mode='wrap')
xy=np.stack([np.roll(h,1,j)-np.roll(h,-1,j) for j in (1,0)],axis=2)
xy*=.078/xy.std()
bump=np.dstack([xy,np.sqrt(1-(xy*xy).sum(2))])
Image.fromarray(np.rint(127.5+127.5*bump).astype('u1')).save(A/'micro.png')

def profile(d,f):
    p=d[:,:3]/12
    x,y,z=p.T.copy();q=abs(x)
    cheek=bell(q,38,19)*bell(y,434,18)
    chin=bell(x,0,21)*bell(y,500,10)
    # Sculpt a softer jaw, chin pad, chin fold and nose tip. Lock the socket.
    p[:,0]*=1-.045*bell(y,481,24)*smooth(z,-6,58)+.019*cheek*smooth(z,34,67)
    p[:,2]+=smooth(z,63,91)*(
       1.28*cheek+1.72*chin-1.19*bell(y,488,6)*bell(x,0,18)
       -1.04*bell(y,477,12)*bell(x,0,24)+1.46*bell(y,436,6)*bell(x,0,10)
       -1.05*bell(y,447,5)*bell(x,0,6)+.84*bell(y,469,3)*bell(x,0,13))
    p[:,1]-=smooth(z,67,98)*bell(y,441,8)*bell(x,0,8)*1.34
    p[:,1]+=smooth(z,17,65)*bell(q,35,15)*bell(y,487,13)*1.32
    # Bring the pinna out at the temple. Sink the scan's cut edge into
    # the side of the neck so it cannot make a triangular lip at the nape.
    ear=smooth(q,61,68)*smooth(z,14,-4)*bell(y,420,29)
    p[:,0]+=np.sign(x)*4.0*ear
    p[:,2]+=15*ear
    neck=smooth(y,444,467)*smooth(z,44,7)*smooth(y,508,495)
    p[:,0]*=1-.11*neck
    p[:,1]+=neck*3
    reshape(d,p,f)
profile(V[group(0)],F[:R[0,1]])
profile(v2,f2)

# Shared overlap normals. Use a single slope through the waistband for
# exposed skin and a soft asymmetric ellipse through the carpal joint.
for gid in range(4,len(R)):
    sl=group(gid);d=V[sl];k=K[sl]
    p=d[:,:3]/12
    x,y,z=p.T
    def relax(mask,weight,direction):
        a=mask&(weight>.0001)
        w=weight[a,None]
        n=d[a,3:6]/32767
        d[a,3:6]=np.rint(normalise((1-w)*n+w*normalise(direction[a]))*32767)
    if gid==7:
        # Gentle flare into the jaw and the clavicles.
        flare=1+.073*bell(y,482,24)+.026*bell(y,552,22)
        x*=flare
        z+=2.2*bell(y,506,31)*smooth(z,-6,48)
        d[:,:3]=np.rint(p*12)
    if gid in [7,8,9,10,19,20,31,32,34,41,47]:
        # The under-panel of the skirt shares this edge even though its
        # material is the knit used to cover the upper legs.
        skin=(k==0) | ((gid==47)&(y<934)&(np.arange(len(y))>=147*66))
        # The Studio undershort has a geometric seam at the waist.
        if gid==47:
            mask=(np.arange(len(d))>=147*66)&(y<971)
            k[mask]=0
            d[mask,6]=np.rint((2788+1.4*x[mask])*9)
            d[mask,8]=np.rint((3350+1.4*x[mask])*9)
            d[mask,7]=d[mask,9]=np.rint((2912+.515*(y[mask]-460))*9)
            d[mask,10]=np.rint(32767*smooth(z[mask],34,-26))
            skin|=mask
        w=smooth(abs(y-920),20,3)
        relax(skin,w,np.c_[x/118,np.full_like(x,-.459),(z-4)/79])
    if gid in [6,29,30,40,48]:
        # Fit both cuff meshes to a common, gently flared wrist. Preserve
        # interior caps and the separate digit chains.
        side=np.sign(x)
        dx=abs(x)-205.25-.043*(y-1090)
        dz=z-18.65-.27*(y-1090)
        a=np.arctan2(dx/24,dz/28)
        r=np.hypot(dx/24,dz/28)
        weight=smooth(y,1052,1081)*smooth(y,1125,1097)*smooth(r,.48,.83)*(k==0)
        taper=bell(y,1087,21)
        rx=26.3-3.7*taper
        rz=32.5-5.69*taper
        x+=side*(rx*sin(a)-dx)*weight
        z+=(rz*cos(a)-dz)*weight
        ny=-.043*sin(a)-.27*cos(a)-.021*(y-1087)*taper
        relax(k==0,weight,np.c_[side*sin(a),ny,.86*cos(a)])
        # Relax the four long fingers into a graduated arc.
        for lo,hi,part in rig['sections']:
            if lo<sl.start or hi>sl.stop or part not in ('Pinky','Ring','Middle','Index'):continue
            j=['Pinky','Ring','Middle','Index'].index(part)
            s=slice(lo-sl.start,hi-sl.start)
            t=smooth(y[s],1146,1217)
            x[s]-=np.sign(x[s])*(10-2*j)*t
            z[s]+=(5-j*1.6)*t
            y[s]-=(4.4-j*1.27)*t
        # The original metal wrist insert sits inside this joint. Keep it
        # clear of both skins throughout wrist rotation.
        inset=(y>1096)&(y<1103)&(k==3)
        x[inset]-=.26*dx[inset]*side[inset]
        z[inset]-=.26*dz[inset]
        ids=(y>1050)&(y<1118)&(k==0)
        d[ids,6]=np.rint(9*(2524+(abs(x[ids])-104)*.45))
        d[ids,7]=np.rint(9*(2918+.50*(y[ids]-585)))
        d[ids,8:10]=d[ids,6:8]
        d[ids,10:]=0
        d[:,:3]=np.rint(p*12)

# Drape the knit over the upper torso with biased underarm and hem folds.
for gid in (46,47):
    d=V[group(gid)];k=K[group(gid)]
    p=d[:,:3]/12;x,y,z=p.T
    a=np.arctan2(x,z+10);u=abs(a)
    if gid==46:
        w=bell(u,1.04,.45)*smooth(y,623,680)*smooth(y,822,785)
        f=2.9*sin(.31*y-7*u+.76*sin(3*a))*w
        f+=2.34*bell(y,779,30)*sin(.279*y-4.2*cos(2*a)+sin(3*a))
        f+=1.11*bell(y,794,17)*sin(.56*y+2.7*sin(3*a))
        f+=1.14*bell(y,686,21)*sin(.363*y+6.7*u)*bell(u,1.03,.34)
        f+=1.25*bell(y,803,1.7)
        f=np.maximum(f,-3.4)*.69
        f*=smooth(y,555,606)
        y+=1.52*sin(2*a-.4)*bell(y,792,32)
    else:
        t=(y-940+7*cos(a)**2)/212
        f=3.05*sin(28*t+1.5*sin(3*a)-4.65*u)*bell(t,.37,.21)
        f+=3.25*sin(34*t-3*sin(a+1.11)+5.2*u)*bell(t,.63,.23)
        f+=3.5*bell(t,.168,.017)-2.13*bell(t,.19,.018)+1.5*bell(t,.029,.018)
        f+=1.35*bell(t,.96,.016)
        f*=.72
        f[np.arange(len(d))>=147*66]=0
        y[:147*66]+=(3.28*sin(2*a+.24)+1.31*sin(4*a))[:147*66]
    x+=sin(a)*f;z+=cos(a)*f
    reshape(d,p,F[R[gid-1,1]:R[gid,1]]-R[gid-1,0])

# Two swept panels. Columns progress from hairline to nape. Rows follow
# follicles outwards from the centre part, over the ear and down the back.
rows=np.array([
 [[0,334,90],[0,299,72],[0,280,42],[0,275,6],[0,283,-43],[0,305,-82],[0,340,-104]],
 [[11,331,92],[11,294,76],[12,275,44],[13,271,5],[11,279,-43],[7,304,-84],[0,350,-110]],
 [[31,338,90],[36,301,77],[42,282,45],[44,280,1],[34,288,-49],[19,313,-91],[0,362,-116]],
 [[48,355,79],[62,321,71],[71,305,42],[73,304,-7],[56,309,-61],[30,332,-101],[0,381,-118]],
 [[58,376,63],[75,357,57],[85,347,31],[87,342,-16],[72,346,-77],[39,364,-108],[0,396,-118]],
 [[60,401,12],[74,396,11],[89,393,21],[91,389,-25],[77,389,-81],[42,400,-109],[0,418,-119]],
 [[59,439,-4],[74,437,-9],[88,440,-13],[92,441,-41],[76,442,-86],[44,448,-110],[0,458,-119]],
 [[41,483,-6],[64,483,-17],[90,489,-23],[91,494,-61],[77,498,-91],[43,499,-115],[0,501,-122]],
 [[35,530,-26],[71,533,-51],[93,535,-62],[95,539,-85],[77,543,-105],[43,551,-119],[0,552,-126]],
 [[36,583,-73],[84,589,-88],[101,590,-91],[103,595,-110],[84,601,-125],[47,605,-133],[0,606,-137]],
 [[60,636,-114],[94,642,-106],[111,646,-112],[113,649,-123],[83,656,-137],[43,657,-145],[0,658,-149]],
 [[60,707,-127],[95,711,-122],[119,713,-128],[118,719,-138],[93,729,-148],[50,732,-151],[0,738,-156]],
 [[62,773,-130],[99,786,-125],[112,790,-134],[109,807,-141],[90,817,-149],[52,826,-153],[0,830,-153]],
])
U=np.linspace(0,1,7)
T=np.array([0,.045,.105,.176,.255,.333,.400,.476,.557,.649,.742,.867,1])
guides=[RectBivariateSpline(T,U,plane) for plane in rows.transpose(2,0,1)]
def sweep(s,u,t,depth):
    x,y,z=[g.ev(t,u) for g in guides]
    phase=u*47+.74*sin(19*t+u*5)+.7*s
    w=smooth(t,.016,.18)*smooth(u,1,.95)
    fan=smooth(t,.324,.87)
    x+=w*(1.62*sin(phase)+.82*sin(phase*2.8)+fan*3.1*sin(17*t+12*u+s*1.8))
    z+=w*(1.8*cos(phase+.5)+fan*3.8*sin(22*t+9*u))
    y+=fan**4*(11*sin(43*u+1.2*s)-13)
    n=np.stack((x/86,np.minimum(y-394,0)/110,z/123),axis=-1)
    n/=np.maximum(.01,np.linalg.norm(n,axis=-1,keepdims=True))
    p=np.stack((x,y,z),axis=-1)+n*np.asarray(depth)[...,None]
    # Asymmetric fringe and tapered ends. Follow the root part towards
    # the occipital region so both panels meet along the centre line.
    p[:,:,1]+=smooth(t,.667,1)*(36*u-60+6*sin(31*u+2*s))
    p[:,:,0]*=1-.148*smooth(t,.739,1)
    p[:,:,0]*=s
    p[:,:,0]+=smooth(t,.51,1)*8+sin(t*11-2)*3.1*smooth(t,.29,.68)+smooth(t,.336,.025)*(-3+sin(11*u))
    p[:,:,2]-=smooth(t,.7,1)*3
    return p
parts=[];tris=[];off=0
rig['fibres']=[]
def patch(p,u,t,s,soft=.0):
    global off
    m,n=u.shape
    if n in (2,4):rig['fibres'].append([len(V)+off,m,n])
    N=np.cross(np.gradient(p,axis=1),np.gradient(p,axis=0))
    if s<0:N*=-1
    N=normalise(N.reshape(-1,3))
    q=p.reshape(-1,3)
    radial=normalise(np.c_[q[:,0]/88,np.minimum(0,q[:,1]-390)/99,q[:,2]/115])
    if np.mean((N*radial).sum(1))<0:N*=-1
    N=normalise(N*(1-soft)+radial*soft)
    uv=np.c_[438+398*u.ravel(),35+550*t.ravel()]
    # The single-chart groom needs no second UV. Store its smooth tangent
    # via a stereographic projection in that unused pair. The top pole
    # cannot occur for these root-to-tip guide curves.
    T=normalise(np.gradient(p,axis=0).reshape(-1,3))
    flow=512*T[:,[0,2]]/np.maximum(.20,1+T[:,1,None])
    parts.append(np.c_[q*12,N*32767,uv*9,flow,np.zeros_like(uv)])
    a=off+np.arange(m*n).reshape(m,n)[:-1,:-1].ravel()
    tris.append(np.c_[a,a+1,a+n,a+1,a+n+1,a+n].ravel())
    off+=m*n
def silk(s):
    grid=lambda a,b:np.meshgrid(np.linspace(0,1,a),np.linspace(0,1,b))
    u,t=grid(95,69)
    patch(sweep(s,u,t,0),u,t,s,.20)
    # Near the part: individual locks. Graduated ribbons break the contour
    # and end independently while the inner surface prevents bald gaps.
    for j in range(98):
        u,t=grid(5,50)
        c=(j+.5+rng.uniform(-.4,.4))/98
        tend=rng.uniform(.928,1.082)
        tc=t*np.minimum(tend,1.)
        width=rng.uniform(.009,.031)*(1-.988*smooth(t,.83,1))
        centre=c+.008*sin(12*t+rng.uniform(0,6))*sin(pi*t)
        a=np.clip(centre+(u-.5)*width,0,1)
        d=(rng.uniform(1.2,4.4)+1.27*sin(13*t+27*c))*smooth(t,0,.11)*(.43+.57*sin(pi*u))
        p=sweep(s,a,tc,d)
        p[:,:,1]+=smooth(t,.8,1)*max(0,tend-1)*523
        p[:,:,0]+=smooth(t,.67,1)*rng.uniform(-10,10)
        tx=rng.uniform(.03,.94)
        patch(p,tx+u*width*1.3,t,s,.63)
    # Smaller rooted hairs near the front edge interrupt the straight
    # contour from the temple to the part and soften the transition.
    for j in range(86):
        u,t=grid(2,18)
        b=rng.uniform(.003,.287)+t*rng.uniform(.028,.109)
        p=sweep(s,.012*u*0.+t*.082,b,1.1+.4*sin(t*pi))
        p[:,:,0]+=s*((u-.5)*.51-(1-t)*rng.uniform(.5,2.9))
        p[:,:,1]+=rng.uniform(0,2.1)*(1-t)
        p[:,:,2]+=rng.uniform(.5,2.2)*(1-t)
        patch(p,rng.uniform(.06,.85)+u*.004,t*.52+.20,s,.80)
    # Fine contour hairs and small layers at the temples.
    for j in range(58):
        u,t=grid(2,39)
        a=rng.uniform(.005,.83)
        b=t*rng.uniform(.52,1.)
        phase=rng.uniform(0,6)
        w=sin(t*pi)**.71
        d=(rng.uniform(2.,8.3)+1.8*sin(12*t+phase))*w
        p=sweep(s,np.clip(a+.014*w*sin(7*t+phase),0,1),b,d)
        p[:,:,0]+=s*(u-.5)*(.02+.52*w)
        p[:,:,2]+=s*(u-.5)*(.02+.44*w)
        patch(p,rng.uniform(.05,.94)+u*.003,t,s,1.)
    for j in range(32):
        u,t=grid(4,42)
        long=j<13
        v=rng.uniform(-1,1)
        pts=np.array([(6,321,85),(29+5*v,335,92),(49+4*v,351,90),
            (56+5*v,387,83+4*v),(56+6*v,422,84+4*v),(62+6*v,459,73),
            (72+8*v,490,48),(68+9*v,520,29)],float)
        pts[2:,0]+=rng.uniform(-2,2)
        if not long:pts[2:,2]-=np.arange(1,7)*6
        pts[2:]+=rng.normal(0,[1.1,1.5,1.6],(6,3))
        pts[:2,2]-=6
        p=CubicSpline(np.linspace(0,1,len(pts)),pts)(t*rng.uniform(.6,1))
        w=.065+(1.28 if j%4==0 else .54)*sin(pi*t)**.49*(1-t**2)
        p[:,:,0]=(p[:,:,0]+(2*u-1)*w)*s
        p[:,:,2]+=sin(u*pi)*w*.63
        patch(p,rng.uniform(.08,.92)+u*.012,t,s,.86)
for s in [-1,1]:silk(s)
F=np.r_[F,np.concatenate(tris)+len(V)]
V=np.vstack([V,np.rint(np.vstack(parts)).astype('i2')]);K=np.r_[K,np.full(off,4)]
R=np.vstack([R,[len(V),len(F)]])
assert len(R)==50 and len(F)%3==0
rig['groups']=len(R)

rig['finishes']=[[int(i),int(K[i-1])] for i in np.r_[np.where(K[1:]!=K[:-1])[0]+1,len(V)]]
file('studio.gz',struct.pack('<II',len(V),len(F))+encode(V,np.r_[F,R.ravel()]))
file('classic.gz',struct.pack('<II',len(v2),len(f2))+encode(v2,f2)+k2.astype('u1').tobytes())
(A/'studio.json').write_text(json.dumps(rig,separators=(',',':')))
