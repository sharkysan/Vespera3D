"""Bake the registered Blender UV layers into fixed UVs for both renderers.
Run with Python, NumPy, SciPy and ImageMagick. Input is the private turnaround
packed in the Blender scene, and the rest arrays from extract.py.
"""
import numpy as np, sys, gzip, struct, subprocess
from scipy.ndimage import map_coordinates,distance_transform_edt
from pathlib import Path
a=np.load(sys.argv[1])
out=Path(__file__).resolve().parents[1]/'assets'
W,H=1440,762
def coords(p):return np.column_stack([p[:,0],1904*1.1-p[:,2],p[:,1]])/1.1
def S(t,a,b):
 k=np.clip((t-a)/(b-a),0,1)
 return k*k*(3-2*k)
def norm(v):return v/np.maximum(1.e-12,np.linalg.norm(v,axis=-1,keepdims=True))
def normals(p,t):
 v=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
 n=np.zeros_like(p)
 for i in range(3):np.add.at(n,t[:,i],v)
 return norm(n)
def mix(x,y,t):return x+(y-x)*np.asarray(t)[...,None]
def pix(uv):return uv*[2048,-1152]+[0,1152]
# Resample the material at surface points. Never use the viewing angle.
raw=subprocess.check_output(['convert',sys.argv[2],'-depth','8','rgb:-'])
src=np.frombuffer(raw,np.uint8).reshape(1152,2048,3)
def tex(p):
 return np.stack([map_coordinates(src[:,:,i],(p[...,1]-.5,p[...,0]-.5),order=1,mode='nearest',output=float) for i in range(3)],axis=-1)
def jpg(name,c):
 h,w=c.shape[:2]
 subprocess.run(['convert','-size',f'{w}x{h}','-depth','8','rgb:-','-sampling-factor','4:4:4','-quality','96',str(out/name)],input=np.clip(c+.5,0,255).astype('u1').tobytes(),check=True)
# Resolve radial overlaps at nose and mouth by depth. The ears get a
# separate radial projection using the pre-registered profile coordinates.
def raster(uv,t,d):
 tri=uv[t];lo=np.maximum(0,np.ceil(tri.min(1))).astype(int)
 hi=np.minimum([1121,H-1],np.floor(tri.max(1))).astype(int)
 wh=np.maximum(0,hi-lo+1);counts=wh.prod(1)
 idx=np.repeat(np.arange(len(t)),counts);off=np.arange(len(idx))-np.repeat(counts.cumsum()-counts,counts)
 x=lo[idx,0]+off%wh[idx,0];y=lo[idx,1]+off//wh[idx,0]
 ax,ay=tri[:,0].T;bx,by=(tri[:,1]-tri[:,0]).T;cx,cy=(tri[:,2]-tri[:,0]).T
 det=bx*cy-cx*by;det[abs(det)<1.e-10]=np.nan
 dx=x-ax[idx];dy=y-ay[idx]
 u=(cy[idx]*dx-cx[idx]*dy)/det[idx];v=(bx[idx]*dy-by[idx]*dx)/det[idx]
 ok=(u>=-1.e-7)&(v>=-1.e-7)&(u+v<=1.0000001)
 ids=t[idx[ok]];b=np.column_stack((1-u[ok]-v[ok],u[ok],v[ok]))
 k=y[ok]*W+x[ok];z=(b*d[ids]).sum(1);order=np.lexsort((-z,k))
 keep=order[np.r_[True,np.diff(k[order])!=0]]
 return k[keep],ids[keep],b[keep]
P=coords(a['Basis']);x,y,z=P.T
tri=a['Find'][:,[0,2,1]].copy()
angle=np.arctan2(x,z-12)
uv=np.c_[560+np.clip(angle,-2.,2.)*272,318+3.19*(y-400)+.88*np.maximum(85-z,0)*S(y,452,506)]
uv[:,1]=np.clip(uv[:,1],6,H-7)
skinT=tri[:81736]
back=np.ptp(angle[skinT],axis=1)>3.
used,remap=np.unique(skinT[back],return_inverse=True)
assert len(used)<=340
orig=np.r_[np.arange(len(P)),used]
k,idx,b=raster(uv,skinT[~back],np.hypot(x,z-12))
def attr(key):
 d=a['F'+key][idx]
 return np.einsum('ij,ij...->i...',b,d)
def project(key):return tex(pix(attr(key)))
colour=mix(mix(project('Front'),project('Cheek'),attr('Oblique')),project('Profile'),attr('Lateral'))
colour=mix(np.array([219.,162.,135.]),colour,attr('Skin coverage'))
colour=mix(colour,project('Ear detail'),attr('Helix'))
colour=mix(colour,[217,161,133],attr('Temple balance')*.74)
colour=mix(colour,[215,157,128],attr('Neck transition'))
# Occlusion under the hairline, plus local de-lighting for the jaw.
wx=(b*x[idx]).sum(1);wy=(b*y[idx]).sum(1);wz=(b*z[idx]).sum(1)
colour=mix(colour,[209.,158.,133.],.85*S(wy,464,497)*S(wz,72,39))
colour*=1.-.034*attr('Lip')[:,None]
sheet=np.full((H,W,3),[218.,161.,133.])
sheet.reshape(-1,3)[k]=colour
# Gutter dilation for mipmaps.
empty=np.ones((H,W),bool);empty.ravel()[k]=False
dist,nn=distance_transform_edt(empty,return_indices=True);mask=(dist<12)&empty
sheet[mask]=sheet[nn[0][mask],nn[1][mask]]
# Local iris coordinates leave travel for the gaze animation.
for side,cy,ox in ((-1,132,277.8),(1,401,461.65)):
 yy,xx=np.mgrid[-108:108,-108:108];r=np.hypot(xx,yy)/6.
 iris=tex(np.stack([ox+xx*(2.59/6),481+yy*(2.53/6)],-1))
 iris*=np.array([.92,.94,.88])
 iris=mix(iris,[29,21,17],.74*np.exp(-((r-5.81)/.50)**2))
 iris=mix(iris,[14,10,8],S(r,2.58,1.9))
 # Keep the red waterline and variation in the white under the lids.
 d=xx/6*side;h=yy/6
 tap=S(abs(d),5.5,14)
 sy=(481+h*2.53*(1-.35*S(-h,0,5)))*(1-tap)+(483.2+h*1.54-.2*d)*tap
 white=tex(np.stack((ox+xx*2.59/6,sy),-1))
 white=mix(white,[176,157,153],.28+.41*S(r,7,5))
 eye=mix(iris,white,S(r,5.84,6.37))
 eye*=1.-(.19*S(-h,-1.5,4)+.08*S(h,1,5))[...,None]
 eye*=1.-.16*S(abs(xx)/6,6,15)[...,None]
 sheet[cy-108:cy+108,1176:1392]=eye
 j=(np.arange(len(P))>=41499)&(np.arange(len(P))<47819)&(x*side>0)
 uv[j]=np.c_[1284+6*(1.1*x[j]-side*32.64),cy+6*(1649.78-a['Basis'][j,2])]
sheet[560:640,1220:1350]=[50,30,23];uv[47819:]=[1284,600]
uv=uv[orig];uv[len(P):]=[1260,699]
uv[:,1]+=3329
N=normals(P,tri)
skinT[back]=len(P)+remap.reshape(-1,3)
jpg('multiview.jpeg',sheet)
# Hair sweep, temple and underlayers share a neutral luminance atlas.
# Keep the map independent of the face so the cut works on every cast.
hg=coords(a['H']);ht=a['Hind']
def behind_ear(p):
 x,y,z=p.T
 d=((y-416)/24)**2+((z-2)/14)**2
 x-=np.sign(x)*11*np.exp(-d)*S(abs(x),50,63)
behind_ear(hg)
hn=normals(hg,ht)
# Unroll the two sweep lattices along the strand direction. The original
# frontal and side bindings are smoothly feathered before sampling the atlas.
def sweep():
 from scipy.ndimage import gaussian_filter1d
 patch=np.full((600,368,3),[74.,49.,32.])
 yy,xx=np.mgrid[0:574,0:352];r=269*yy/573;c=68*xx/351
 def interp(key):
  w=a['H'+key][:270*69].reshape(270,69,-1)
  return np.stack([map_coordinates(v,(r,c),order=1,mode='nearest') for v in w.transpose(2,0,1)],axis=-1)
 fr=tex(pix(interp('Sweep')));sd=tex(pix(interp('Temple sweep')))
 lum=mix(fr,sd,interp('Sweep blend')[:,:,0])@[.25,.61,.14]
 fade=interp('Nape')[:,:,0]
 lum=mix(lum[...,None],np.full((574,352,1),87.),fade*.84)[:,:,0]
 rng=np.random.default_rng(8)
 grain=rng.normal(size=574)
 w=yy+.75*np.sin(.087*xx+.033*yy)+.57*np.sin(.051*xx+.135*yy)
 modulation=np.interp(w,np.arange(574),grain)*8+4*np.sin(2.5*w)
 lum=(lum*.77+19+modulation)*(.81+.19*S(c,0,12))
 patch[6:580,8:360]=np.clip(lum[...,None]*[1.13,.87,.67],9,199)
 return patch
hair=sweep()
for j in range(354):hair[586:,j+6]=np.array([1.,.76,.54])*(36+j*.395)
jpg('chignon.jpeg',hair)
jj=np.arange(len(hg))
huv=np.c_[8+(jj%69)*351/68,6+(jj//69)*573/269]
k=jj[18630:]-18630
huv[18630:]=np.c_[94+(k%61)*1.36,22+(k//61)*.56]
huv+=np.array([2184,8])
np.random.seed(2026)
# Hair ribbons trace a representative subset of the actual groom curves.
steps=20;ids=np.sort(np.random.choice(9335,2050,replace=False))
samples=np.rint(np.linspace(0,37,steps)).astype(int)
strands=coords(a['strands'][ids][:,samples].reshape(-1,3)).reshape(-1,steps,3)
behind_ear(strands.reshape(-1,3))
axis=norm(np.gradient(strands,axis=1))
outer=norm(strands-[0,405,-3])
tangent=norm(np.cross(axis,outer))
width=np.clip(4.5*a['radius'][ids][:,samples],.041,.174)*np.linspace(1.23,.50,steps)
sp=(strands[:,:,None,:]+tangent[:,:,None,:]*width[:,:,None,None]*np.array([-1,1])[:,None]).reshape(-1,3)
sn=norm(np.cross(tangent,axis)).repeat(2,axis=1).reshape(-1,3)
sh=np.random.beta(2.,2.4,len(ids))
su=np.c_[2190+350*sh,600+0*sh].repeat(steps*2,axis=0)
j=(len(hg)+np.arange(len(sp)).reshape(-1,steps,2)[:,:-1,0]).ravel()
st=(j[:,None]+[0,1,2,2,1,3]).reshape(-1,3)
# Short-column delta coding keeps the transfer compact. Millimetre-scale
# precision is finer than the web base mesh, including on the morphs.
def pack(x,dtype='<i2'):
 d=np.asarray(x).astype(dtype)
 return np.diff(d.T,axis=1,prepend=np.zeros((d.shape[1],1),dtype=dtype)).astype(dtype).tobytes()
def surface(p,n,uv):
 raw=np.rint(np.c_[p*48,n*32767,uv*8])
 assert np.max(abs(raw))<=32767
 return pack(raw)
m=coords(a['M']);mn=normals(m,a['Mind'])
file=struct.pack('<8I',len(orig),tri.size,len(m),len(hg),len(ids),steps,ht.size+st.size,1)
file+=surface(P[orig],N[orig],uv)
file+=pack(tri.reshape(-1,1),'<i4')
file+=np.where(orig<41499,0,np.where(orig<47819,10,11)).astype('u1').tobytes()
file+=pack(np.rint(np.c_[m*48,mn*32767]))
for name in ('Smile','Smirk','Focus','Concern','Surprise','Blink'):
 d=coords(a[name])-P
 # The exported cage has no subdivision-shell modifier. Correct corneal
 # penetration at full closure and preserve the circular iris under strain.
 orb=S(abs(x),6,16)*S(abs(x),55,43)*S(z,47,70)*S(y,376,393)*S(y,433,412)
 if name=='Blink':
  upper=orb*S(d[:,1],.16,4.6)
  d[:,2]+=upper*2.18
  d[:41499,1]+=1.32*upper[:41499]
  # Close the lash fringe along the rim of the relaxed lower eyelid.
  lid=407.75-2.95*((abs(x[47819:])-29.)/13.)**2-.094*(abs(x[47819:])-29)
  d[47819:,1]=.84*(lid-y[47819:])+.16*d[47819:,1]
  d[47819:,2]+=2.12*upper[47819:]
  d[41499:47819,2]-=2.8
 else:
  d*=1.-orb[:,None]*(.59 if name=='Surprise' else .39)
  d[41499:47819]=0
 file+=pack(np.rint(d[orig]*192))
file+=surface(np.vstack([hg,sp]),np.vstack([hn,sn]),np.vstack([huv,su]))
file+=pack(np.vstack([ht,st]).reshape(-1,1),'<i4')
(out/'multiview.gz').write_bytes(gzip.compress(file,compresslevel=7,mtime=0))
print(len(orig),len(file),len(sp),len(hg),len(ht)+len(st))
