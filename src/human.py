"""Register the MakeHuman adult mesh to Vespera's wardrobe in rest space.
The anatomical quad cage is subdivided before sampling radial charts. These
charts retain the form of the muscles while sharing vertices at outfit seams.
The fit uses the CC0 core asset data only. No generator binaries are required.
"""
from pathlib import Path
import json
import numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator as P,RectBivariateSpline
from scipy.ndimage import gaussian_filter
from scipy.sparse import coo_matrix
from functools import lru_cache

assets=Path(__file__).resolve().parent/'assets'/'human'
def cage():
    v=[];faces=[];region=''
    for line in (assets/'base.obj').read_text().splitlines():
        if line.startswith('v '):v.append(line.split()[1:4])
        elif line.startswith('g '):region=line.split()[1]
        elif line.startswith('f ') and region=='body':
            faces.append([int(token.split('/')[0])-1 for token in line.split()[1:]])
    pts=np.array(v,float)
    def delta(name):
        d=np.loadtxt(assets/(name+'.target'))
        offsets=np.zeros_like(pts);offsets[d[:,0].astype(int)]=d[:,1:4]
        return offsets
    prefix='female-young-averagemuscle-averageweight-'
    pts+=delta('caucasian-female-young')+.28*delta('universal-female-young-maxmuscle-averageweight')
    pts+=.34*delta(prefix+'maxcup-averagefirmness')+.31*delta(prefix+'averagecup-maxfirmness')
    pts+=.45*delta('breast-point-decr')
    weights=json.loads((assets/'default_weights.mhw').read_text())['weights']
    def total(*kinds):
        w=np.zeros(len(pts))
        for k,l in weights.items():
            if k.startswith(kinds):
                for i,j in l:w[i]+=j
        return w
    arm=total('upperarm','lowerarm','wrist','finger','metacarpal')
    leg=total('upperleg','lowerleg','foot','toe')
    return np.c_[pts,arm,leg],np.array(faces)

def divide(p,f):
    """Catmull-Clark on the manifold portion of the source cage."""
    v=len(p);n=len(f)
    pairs=np.stack([f,np.roll(f,-1,axis=1)],axis=-1).reshape(-1,2)
    edges,inv=np.unique(np.sort(pairs,axis=1),axis=0,return_inverse=True)
    inc=inv.reshape(n,4)
    def average(ids,length,cols):
        m=coo_matrix((np.ones(ids.size),(ids.ravel(),np.repeat(np.arange(len(ids)),ids.shape[1]))),shape=(length,len(ids))).tocsr()
        return (m@cols)/np.maximum(1,np.asarray(m.sum(1)))
    fp=p[f].mean(1)
    em=p[edges].mean(1)
    ep=(em+average(inc,len(edges),fp))*.5
    deg=np.bincount(f.ravel(),minlength=v)[:,None]
    corners=p+(average(f,v,fp)+2*average(edges,v,em)-3*p)/np.maximum(deg,1)
    nxt=np.stack([f,inc+v,np.broadcast_to((np.arange(n)+v+len(ep))[:,None],f.shape),np.roll(inc,1,axis=1)+v],-1)
    return np.vstack([corners,ep,fp]),nxt.reshape(-1,4)

def smooth(x,a,b):
    v=np.clip((x-a)/(b-a),0,1)
    return v*v*(3-2*v)
def curve(q,rows):
    tab=np.asarray(rows,float)
    return P(tab[:,0],tab[:,1:])(np.clip(q,tab[0,0],tab[-1,0])).T

class Sections:
    def __init__(self,X,Y,Z,start,end,scale,centred=False):
        a=np.arctan2(X,Z)
        r=np.hypot(X,Z)
        yg=np.linspace(start,end,int((end-start)/2)+1)
        ag=np.linspace(0,np.pi,108) if centred else np.linspace(-np.pi,np.pi,128)
        yy,aa=np.meshgrid(yg,ag,indexing='ij')
        def polar(y,a):return np.column_stack((y.ravel(),scale*np.sin(a.ravel()),scale*np.cos(a.ravel())))
        tree=cKDTree(polar(Y,a))
        d,i=tree.query(polar(yy,aa),k=10)
        wt=1/(.55+d**2)
        sample=((wt*r[i]).sum(1)/wt.sum(1)).reshape(aa.shape)
        self.distance=d[:,0].reshape(aa.shape)
        sample=gaussian_filter(sample,(1.15,.92),mode=('nearest','reflect' if centred else 'wrap'))
        if not centred:
            sample[:,0]=sample[:,-1]=(sample[:,0]+sample[:,-1])*.5
            sample/=sample.mean(axis=1,keepdims=True)
        self.eval=RectBivariateSpline(yg,ag,sample).ev
        self.conf=RectBivariateSpline(yg,ag,gaussian_filter(self.distance,1.9)).ev
        self.start,self.end=start,end
    def sample(self,y,a):
        y=np.clip(y,self.start,self.end)
        return self.eval(y,a),smooth(self.conf(y,a),17.,5.)

@lru_cache(None)
def charts():
    p,f=cage()
    for i in range(2):p,f=divide(p,f)
    p=p[np.unique(f)]
    x,y,z,arm,leg=p.T
    x=np.abs(x)
    # Spine offset, transverse registration and sagittal scale.
    Y,Xscale,Zzero,Zscale=curve(y,[
      [.75,979,90,.26,110],[1.47,920,89,.51,110],[2.08,867,89,.60,111],
      [2.6,819,93,.605,112],[3,787,96,.505,109],[3.39,748,94,.36,109],
      [3.87,700,95,.295,109],[4.24,661,99,.244,110],
      [4.55,627,102,.216,110],[4.87,600,98,.14,104],[5.3,558,90,.10,101],[5.85,495,87,.1,99]])
    X=x*Xscale;Z=(z-Zzero)*Zscale
    good=(arm<.22)&(leg<.23)&(y>1.06)&(y<5.7)
    body=Sections(X[good],Y[good],Z[good],535,932,113,True)
    # Reorient both A-pose arm segments along the sleeve axis without
    # flattening the elbow or the deltoid. Distances follow the bone.
    def align(start,end,span):
        d=np.array(end)-start
        u=d/np.linalg.norm(d)
        v=np.cross([0.,0.,1.],u);v/=np.linalg.norm(v)
        w=np.cross(u,v)
        r=np.c_[x,y,z]-start
        return r@v*94,(r@u)*span/np.linalg.norm(d),r@w*94
    a=[1.554,4.559,.209];b=[3.134,2.83,.248];c=[4.238,1.622,1.608]
    dx,dy,dz=align(a,b,226)
    ex,ey,ez=align(b,c,216)
    fade=smooth(dy+ey,171,281)
    X=dx*(1-fade)+ex*fade;Y=638+dy*(1-fade)+(226+ey)*fade;Z=dz*(1-fade)+ez*fade
    good=(arm>.58)&(Y>583)&(Y<1080)
    arms=Sections(X[good],Y[good],Z[good],627,1020,37)
    Y=1017-y*100
    X0,Z0=curve(Y,[[920,.81,.19],[1030,.864,.25],[1120,.922,.344],[1200,1.005,.46],[1290,1.17,.533],[1390,1.354,.483],[1525,1.468,.25],[1660,1.6,.223]])
    good=(leg>.48)&(Y>1003)&(Y<1610)
    legs=Sections((x-X0)[good]*94,Y[good],(z-Z0)[good]*94,1084,1570,67)
    return body,arms,legs

def register_body(x,y,z):
    a=np.arctan2(np.abs(x),z)
    r=np.maximum(1,np.hypot(x,z))
    shape,confidence=charts()[0].sample(y,a)
    # Cushion very tight folds under rigid panels and preserve shared edges.
    w=smooth(y,548,605)*smooth(y,920,889)*confidence
    w*=1.-.91*smooth(a,.77,1.43)*smooth(y,740,680)
    w*=.86-.24*smooth(a,.75,1.9)
    change=28*np.tanh((shape-r)/28)*w
    return x*(1+change/r),z*(1+change/r)

def register_limb(x,y,z,cx,cz,side,arm):
    h=x*side-cx;depth=z-cz
    a=np.arctan2(h,depth)
    shape,confidence=charts()[1 if arm else 2].sample(y,a)
    if arm:fade=smooth(y,657,750)*smooth(y,999,923)
    else:fade=smooth(y,1064,1138)*smooth(y,1506,1440)*(1-smooth(abs(y-1224),39,2))
    scale=1+fade*confidence*(.18 if arm else .145)*np.tanh((shape-1)*5)
    return side*(cx+h*scale),cz+depth*scale
