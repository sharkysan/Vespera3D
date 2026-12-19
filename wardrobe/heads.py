"""Register the two casting photos on the USC ICT FaceKit template.
Point ICT_MODEL to a local copy of the FaceXModel directory from
https://github.com/USC-ICT/ICT-FaceKit (MIT, see assets/ICT-LICENSE.txt).
Coordinates for fitting and skin projection are deliberately independent.
"""
import numpy as np
from scipy.interpolate import RBFInterpolator
from pathlib import Path
import os
from functools import lru_cache
root=Path(os.getenv("ICT_MODEL","FaceXModel"))
marks=[1225,1888,1052,367,1719,1722,2199,1447,966,3661,4390,3927,3924,2608,3272,4088,3443,268,493,1914,2044,1401,3615,4240,4114,2734,2509,978,4527,4942,4857,1140,2075,1147,4269,3360,1507,1542,1537,1528,1518,1511,3742,3751,3756,3721,3725,3732,5708,5695,2081,0,4275,6200,6213,6346,6461,5518,5957,5841,5702,5711,5533,6216,6207,6470,5517,5966]
@lru_cache(None)
def read(name):
    return np.array([list(map(float,l.split()[1:4])) for l in (root/(name+'.obj')).open() if l.startswith('v ')])
def norm(a):return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1.e-9)
def step(a,b,x):
    t=np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)
def cast(alt=False):
    base=read('generic_neutral_mesh')
    faces=[[int(p.split('/')[0])-1 for p in l.split()[1:]] for l in (root/'generic_neutral_mesh.obj').open() if l.startswith('f ')]
    blinks=read('eyeBlink_R')+read('eyeBlink_L')-base
    # Positions in costume space, fitted at the jaw, orbital ridge, lip
    # vermilion and bridge. The pupil line is shared by both identities.
    src=[];dst=[]
    def point(a,b):
        src.append(a);dst.append(b)
        if abs(a[0])>.001:
            src.append(a*[-1,1,1]);dst.append(np.array(b)*[-1,1,1])
    for i,b in {
      0:(-68,419,34),1:(-67,441,39),2:(-64,460,45),3:(-60,479,52),4:(-50,500,62),5:(-36,517,72),6:(-26,524,83),7:(-13,530,93),8:(0,531,96),
      17:(-57,404,76),18:(-49,398,89),19:(-38,397,97),20:(-24,399,102),21:(-12,403,104),
      27:(0,420,103),28:(0,431,109),29:(0,441,117),30:(0,458,125),31:(-13,466,108),32:(-6,467,111),33:(0,470,112),
      36:(-46,421,85),37:(-39,417,94),38:(-27,416,97),39:(-16,424,94),40:(-27,426,95),41:(-39,425,92),
      48:(-27,488,95),49:(-19,486,104),50:(-8,483,109),51:(0,484,110),55:(20,497,102),56:(11,501,107),57:(0,502,108),
      60:(-24,489,95),61:(-11,490,103),62:(0,491,104),65:(12,491,103),66:(0,491.6,104)
    }.items():
        x,y,z=b
        if alt:
            x*=1.055 if i<=6 else 1.03 if i>=48 else 1.
            y+=(-2 if i<9 else 1 if i<27 else -2 if 30<=i<=35 else 0)
            z+=(-1 if i<=8 else -3 if 28<=i<=33 else 2 if i>=48 else 0)
        point(base[marks[i]],(x,y,z))
    for a,b in [
        ((0,8,10.3),(0,377,102)),((0,11,8.65),(0,347,89)),((0,14.5,1.4),(0,308,13)),((6.8,9,5),(60,367,48)),
        ((0,5,-8.7),(0,406,-80)),((8.9,2,1),(74,434,7)),((6.5,1,7),(61,446,68)),((4,1,9.7),(39,448,95 if alt else 96)),
        ((0,-7,10.9),(0,522,98 if not alt else 97)),((0,-9,5.9),(0,538,45)),((0,-10,-6.6),(0,548,-45)),((6,-9,0),(44,538,1)),
        ((0,-5.3,11.05),(0,510,101)),((0,-1.85,11.57),(0,478,108)),
        ((3.1,3.6,7.9),(31,420,80)),((3.1,3.6,9.65),(31,420,97))]:
        point(np.array(a),b)
    warp=RBFInterpolator(np.array(src),np.array(dst),smoothing=.12)
    tris=[]
    for j,face in enumerate(faces):
        if j<11144 or 21496<=j<22296 or 23094<=j<23894:
            for t in range(2,len(face)):tris.append([face[0],face[t],face[t-1]])
    ids,F=np.unique(np.array(tris).ravel(),return_inverse=True);F=F.reshape(-1,3)
    raw=base[ids];v=warp(raw);delta=warp(blinks[ids])-v
    eye=ids>=21451
    # Crop the scan collar inside the articulated neck. Keep the under-chin surface.
    x,y,z=v.T
    t=step(504,549,y)*step(99,55,z)
    x*=1-.34*t;z*=1-.30*t
    # Tuck the edge of the collar into the animated neck behind the chin.
    throat=step(497,541,y)*step(97,46,z)
    y-=throat*11
    # Round the infratip and chin without moving the lip seam.
    z-=np.exp(-(x/11)**2-((y-456)/13)**2)*step(106,120,z)*3.6
    y-=np.exp(-(x/14)**2-((y-461)/11)**2)*step(102,119,z)*2.3
    y+=step(506,542,y)*step(92,55,z)*2
    z+=step(88,102,z)*np.exp(-(x/18)**2-((y-492)/3)**2)*2
    delta[eye]=0
    keep=raw[:,1]>-8.95
    F=F[keep[F].all(1)]
    delta*=step(14,8,abs(y-421))[:,None]
    # Split edges and smooth the surface without shrinking the eyelid margins.
    e,inv,cnt=np.unique(np.sort(F[:,[[0,1],[1,2],[2,0]]],axis=2).reshape(-1,2),axis=0,return_inverse=True,return_counts=True)
    a,b,c=F.T;u,w,q=(inv.reshape(-1,3)+len(v)).T
    F=np.vstack([np.c_[a,u,q],np.c_[b,w,u],np.c_[c,q,w],np.c_[u,w,q]])
    def subdiv(p):
        new=p[e].mean(1);sums=np.zeros_like(p);num=np.zeros(len(p))
        for i in [0,1]:
            np.add.at(sums,e[:,i],p[e[:,1-i]]);np.add.at(num,e[:,i],1)
        k=.27*np.ones(len(p));k[np.unique(e[cnt<2])]=0
        return np.vstack([p+(sums/np.maximum(num[:,None],1)-p)*k[:,None],new])
    v=subdiv(v);delta=subdiv(delta);eye=np.r_[eye,eye[e[:,0]]]
    d=np.cross(v[F[:,1]]-v[F[:,0]],v[F[:,2]]-v[F[:,0]])
    ns=np.zeros_like(v)
    for j in range(3):np.add.at(ns,F[:,j],d)
    ns=norm(ns)
    x,y,z=v.T
    # Reproject the casting plate at every vertex. Keep a safe margin from
    # the portrait background at ears and chin, and fade into the neck colour.
    if not alt:
        uv=np.c_[263+x*2.22,291+(y-421)*2.22]
        uv[:,0]+=3*step(421,474,y)-5*step(405,341,y)
        uv[:,1]+=np.interp(y,[335,396,420,455,469,483,490,502,528],[16,6,0,8,5,1,0,1,-1])
        limits=np.interp(y,[335,400,450,480,500,512,530],[105,137,133,116,104,78,39])
        uv[:,0]=np.clip(uv[:,0],259-limits,259+limits)
        uv[:,1]=np.clip(uv[:,1],110,532)
        uv=(uv-[48,64])*1.536+[4,3329]
    else:
        uv=np.c_[282+x*3.01,246+(y-421)*2.9]
        uv[:,0]+=4*step(430,478,y)-7*step(399,351,y)
        uv[:,1]+=np.interp(y,[335,396,420,455,469,483,490,502,528],[24,21,0,17,11,-3,-6,-1,-2])
        limits=np.interp(y,[335,400,425,450,480,498,510,523,531],[115,187,174,155,135,106,83,51,27])
        uv[:,0]=np.clip(uv[:,0],280-limits,280+limits)
        uv[:,1]=np.clip(uv[:,1],54,541)
        uv=(uv-[27,25])*1.44+[716,3329]
    blend=np.maximum.reduce([step(84,51,z),step(51,64,np.abs(x)),step(510,530,y),step(369,342,y)])
    if alt:
        # The dark background under the cheek on the second portrait
        # must never stretch around the mandible, even in profile.
        limit=np.interp(y,[429,450,479,496,511,530],[63,56,48,39,28,14])
        blend=np.maximum(blend,step(limit-18,limit,abs(x))*step(432,448,y))
    # Photographic cornea over real eye spheres. Tighten the texture around
    # the lid when the aperture closes.
    # Attenuate the light in the nostrils and mouth cavity.
    cavity=(step(7,5,abs(abs(x)-9))*step(3,1,abs(y-464))*step(114,110,z)*step(90,102,z))
    mats=np.where(eye,10,0)
    data=np.c_[v*12,ns*32767,uv*9,np.broadcast_to(np.array([2160,3390])*9,uv.shape),blend*32767,np.zeros(len(v))]
    data[cavity>.35,8]=1790*9
    data[:,10]=np.maximum(data[:,10],cavity*.35*32767)
    # Fine tapered lashes grow along the lid, following its recorded blink.
    strips=[];cursor=len(v);fs=[F];motion=[delta]
    for sign in [-1,1]:
        lid=np.arange(6548,6590)
        lid=lid[base[lid,1]>3.53];lid=lid[np.argsort(base[lid,0])]
        roots=warp(base[lid]);closed=warp(blinks[lid])
        for j,t in enumerate(np.linspace(.02,.995,47)):
            def get(path):return np.array([np.interp(t,np.linspace(0,1,len(lid)),col) for col in path.T])
            start=get(roots)*[sign,1,1]+[0,.65,.14]
            shut=get(closed)*[sign,1,1]+[0,.65,.14]
            h=np.linspace(0,1,6)[:,None];size=(2.2+3.6*t**.6)*(.9+.1*np.cos(j*1.45))
            p=start+np.c_[sign*size*h*(t*.64+.13*np.sin(j*4)),size*h*(.04-.51*h),size*h*(1-.24*h)]
            diff=shut-start+np.c_[0*h,size*h*.94,-size*h*.18]
            r=(1-h)*.22+.02
            pts=np.vstack([p+np.c_[r,r*.3,r*0],p-np.c_[r,r*.3,r*0]])
            motion.append(np.vstack([diff,diff]))
            strips.append(np.c_[pts*12,np.tile([0,-21000,24500,1783*9,3390*9,1783*9,3390*9,0,0],(12,1))])
            g=np.arange(5)[:,None]+cursor;fs.extend([g+[0,1,6],g+[6,1,7]]);cursor+=12
    v=np.rint(np.vstack([data,*strips])).astype('<i2')
    delta=np.rint(np.vstack(motion)*40).astype(int)
    movers=np.where(np.any(abs(delta)>1,axis=1))[0]
    return v,np.vstack(fs).ravel(),np.r_[mats,np.full(len(v)-len(mats),11)].astype('u1'),np.c_[movers,delta[movers]].ravel().tolist()
