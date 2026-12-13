"""Vespera III. Rest coordinates in millimetres, +Y up and +Z toward camera."""
import numpy as np
from numpy import pi, sin, cos, sqrt, exp, clip, abs, maximum, minimum
from scipy.interpolate import PchipInterpolator, CubicSpline
from pathlib import Path
root=Path(__file__).resolve().parent.parent
rng=np.random.default_rng(901782)
def V(*args):return np.stack(np.broadcast_arrays(*args),-1)
def one(v):return v/maximum(1e-10,np.linalg.norm(v,axis=-1,keepdims=True))
def G(x,a,w):return exp(-((x-a)/w)**2)
def S(x,a,b):
 t=clip((x-a)/(b-a),0,1)
 return t*t*(3-2*t)
def curve(x,pts):
 a,b=np.array(pts).T
 return PchipInterpolator(a,b)(clip(x,a[0],a[-1]))
def mix(a,b,t):
 t=np.asarray(t)[...,None]
 return a*(1-t)+np.array(b)*t
def normal(p,f):
 t=p[f]
 w=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])
 return one(np.stack([np.bincount(f.ravel(),np.repeat(q,3),minlength=len(p)) for q in w.T],1))
def grids(n,m):return np.meshgrid(np.linspace(0,1,n+1),np.linspace(0,1,m+1))
parts=[]
# id 0 skin, 1 eye, 2 hair, 3 lashes, 4 leather, 5 suede, 6 gold, 7 horn, 8 garnet, 9 liner
def add(label,p,f,c,k=4,n=None,uv=None):
 p=np.asarray(p).reshape(-1,3)
 f=np.asarray(f).reshape(-1,3)
 if n is None:n=normal(p,f)
 c=np.broadcast_to(np.asarray(c).reshape(-1,3),p.shape)
 k=np.broadcast_to(np.asarray(k).ravel(),len(p))
 if uv is None:uv=np.zeros((len(p),2))
 uv=uv.reshape(len(p),-1)
 if uv.shape[1]==2:uv=np.column_stack((uv,np.zeros(len(p))))
 parts.append((label,p,f,n.reshape(-1,3),c,k,uv))
def surface(label,p,c,k=4,flip=False,n=None,uv=None,wrap=True):
 i=np.arange(p.size//3).reshape(p.shape[:-1])
 a,b,q,r=i[:-1,:-1],i[:-1,1:],i[1:,:-1],i[1:,1:]
 f=V(a,b,q,b,r,q).reshape(-1,3)
 if flip:f=f[:,::-1]
 if n is None:
  n=one(np.cross(np.gradient(p,axis=1),np.gradient(p,axis=0)))*(-1 if flip else 1)
  if wrap:n[:,0]=n[:,-1]=one(n[:,0]+n[:,-1])
 add(label,p,f,c,k,n,uv)
def ball(label,ctr,rad,col,k=6,N=12,M=8):
 u,v=grids(N,M);a=2*pi*u;t=(v-.5)*pi
 n=V(sin(a)*cos(t),sin(t),cos(a)*cos(t))
 surface(label,ctr+rad*n,col,k,n=one(n/rad))
def frame(path,init=(0,0,1)):
 tangent=one(np.gradient(path,axis=0))
 axis=one(np.cross(tangent,init))
 return axis,np.cross(axis,tangent),tangent
def cord(label,path,r,c,k=6,N=7,init=(0,0,1)):
 t=np.linspace(0,2*pi,N+1)[None,:,None]
 A,B,_=frame(path,init)
 n=cos(t)*A[:,None,:]+sin(t)*B[:,None,:]
 p=path[:,None,:]+np.asarray(r).reshape(-1,1,1)*n
 surface(label,p,c,k,True,n)
def combine():
 start=0;ids=[];ps=[];fs=[];ns=[];cs=[];ks=[];ts=[]
 for name,p,f,n,c,k,uv in parts:
  if not ids or ids[-1][0]!=name:ids.append([name,start,0,0])
  ids[-1][2]+=len(p)
  ids[-1][3]+=f.size
  ps.append(p);fs.append(f+start);ns.append(n);cs.append(c);ks.append(k);ts.append(uv)
  start+=len(p)
 return ids,*(np.concatenate(a) for a in (ps,fs,ns,cs,ks,ts))
