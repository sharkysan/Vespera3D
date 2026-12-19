"""Fit the portrait to the original skeleton and assemble the extra wardrobe modules."""
from pathlib import Path
import numpy as np
import json,gzip,base64,re,struct
A=Path(__file__).resolve().parent/'assets'
def file(name,blob):
    (A/name).write_bytes(gzip.compress(blob,6,mtime=0))
def encode(v,f):
    return np.diff(v.astype('<i2').T,axis=1,prepend=0).astype('<i2').tobytes()+np.diff(f,prepend=0).astype('<i4').tobytes()
class Surface:
    def __init__(self):
        self.v=[];self.f=[];self.m=[]
    def patch(self,fn,n,m,kind,swatch):
        # Uniform surface chart with smooth normals, double sided in both renderers.
        u,t=np.meshgrid(np.linspace(0,1,n+1),np.linspace(0,1,m+1))
        p=np.stack(np.broadcast_arrays(*fn(u,t)),axis=-1)
        normal=np.cross(np.gradient(p,axis=1),np.gradient(p,axis=0))
        normal/=np.maximum(1e-7,np.linalg.norm(normal,axis=2,keepdims=True))
        if np.mean(p[:,:,2]*normal[:,:,2]+p[:,:,0]*normal[:,:,0])<0:normal*=-1
        uv=np.stack([(2300+swatch*300 if swatch<4 else 3460)+u*(242 if swatch<4 else 165),3370+t*550 if swatch<=3 else 3370+(swatch-4)*313+t*245],axis=-1)
        a=len(self.v)+np.arange((m+1)*(n+1)).reshape(m+1,n+1)[:-1,:-1]
        self.f.extend(np.stack((a,a+1,a+n+1,a+1,a+n+2,a+n+1),axis=-1).ravel())
        self.v.extend(np.concatenate((p*12,normal*32767,uv*9,uv*9,np.zeros_like(uv)),axis=-1).reshape(-1,12))
        self.m.extend([kind]*p.shape[0]*p.shape[1])
    def jewel(self,x,y,z,r,h,q,kind,sw):
        self.patch(lambda u,t:(x+r*np.cos(2*np.pi*u)*np.sin(np.pi*t),y+h*np.cos(np.pi*t),z+q*np.sin(2*np.pi*u)*np.sin(np.pi*t)),16,10,kind,sw)
    def array(self):
        v=np.rint(self.v)
        assert v.min()>=-32768 and v.max()<=4096*9
        return v.astype('<i2'),np.array(self.f),np.array(self.m,dtype='u1')
def assemble():
    blob=gzip.decompress((A/'atelier.gz').read_bytes())
    N,I=struct.unpack('<II',blob[:8])
    V=np.cumsum(np.frombuffer(blob,'<i2',12*N,8).reshape(12,-1),1,dtype=np.int16).T
    raw=np.cumsum(np.frombuffer(blob,'<u4',offset=8+24*N),dtype=np.uint32)
    F=raw[:I];R=raw[I:].reshape(-1,2).astype(int)
    rig=json.loads((A/'rig.json').read_text())
    kinds=np.repeat([v for _,v in rig['finishes']],np.diff([0]+[i for i,_ in rig['finishes']]))
    # Blend the original bodice shadows out at the midriff.
    torso=V[R[6,0]:R[7,0]]
    ty=torso[:,1]/12
    # Preserve the photographic clavicle and waist, use one continuous
    # skin chart on the support volume. Never interpolate across atlas islands.
    tx,tz=torso[:,0]/12,torso[:,2]/12
    band=(ty>677)&(ty<866)
    r=(ty>670)&(ty<871)
    torso[r,8]=np.rint((1368+.63*tx[r])*9)
    torso[r,9]=np.rint((2460+1.25*(ty[r]-670))*9)
    torso[r,10]=np.rint(32767*np.clip(np.minimum((ty[r]-677)/28,(866-ty[r])/32),0,1))
    # Keep the original skin lighting at the transition, without sampling
    # any garment texels, even at grazing angles.
    edge=band&(ty>803)&(tz>0)
    torso[edge,7]=np.maximum(ty[edge],846)*9
    torso[edge,6]=np.clip(torso[edge,6],191*9,385*9)
    # Smooth the transition into the separate waist and leg fittings.
    waist=ty>875
    torso[waist,8:10]=np.array([2215,3390])*9
    torso[waist,10]=np.rint(32767*np.clip((ty[waist]-891)/26,0,1))
    # A single chart covers the neck through the entire head-turn range.
    neck=ty<591
    torso[neck,8:10]=np.array([2215,3390])*9
    torso[neck,10]=np.rint(32767*np.clip((583-ty[neck])/32,0,1))
    from nightfall import refit,domino
    V,F,kinds=refit(V,F,R,kinds,rig)
    # Soften the extreme crown flattening of the older bundled hair.
    # Round the centre part at the crown.
    hair=V[R[14,0]:R[15,0]]
    x,y,z=hair[:,:3].T/12
    hair[:,1]+=np.rint(12*(3.8*np.exp(-(x/22)**2)-8*np.exp(-(x/58)**2))*np.clip((335-y)/38,0,1)).astype('i2')
    from heads import cast
    p,f,k,blink=cast()
    p2,f2,k2,blink2=cast(True)
    rig['lids']=[blink,blink2]
    rig['license']=(A/'ICT-LICENSE.txt').read_text()
    n,m=R[0]
    assert len(p2)<=len(p) and len(f2)<=len(f)
    classic=struct.pack('<II',len(p2),len(f2))+encode(p2,f2)+k2.astype('u1').tobytes()
    file('classic.gz',classic)
    dv,df=len(p)-n,len(f)-m
    V=np.vstack([p,V[n:]]);F=np.r_[f,F[m:]+dv]
    kinds=np.r_[k,kinds[n:]]
    R+=[dv,df]
    for r in rig['sections']:r[0]+=int(dv);r[1]+=int(dv)
    from collection import collection
    from itertools import chain
    for part in chain(collection(V,F,R,kinds.copy(),rig,Surface),[domino(Surface,p,p2)]):
        v,f,mat=part[:3]
        if len(part)==4:
            rig['sections'].append([int(len(V)+part[3]),len(V)+len(v),'arm'])
        elif len(part)==5:
            first,pad=part[3:]
            for lo,hi,name in list(rig['sections']):
                if lo>=first and hi<=R[6,0]:
                    rig['sections'].append([int(lo-first+len(V)+pad),int(hi-first+len(V)+pad),name])
        F=np.r_[F,f+len(V)];V=np.vstack([V,v]);kinds=np.r_[kinds,mat]
        R=np.vstack([R,[len(V),len(F)]])
    rig['finishes']=[[int(i),int(kinds[i-1])] for i in np.r_[np.where(kinds[1:]!=kinds[:-1])[0]+1,len(V)]]
    rig['groups']=len(R)
    print(len(V),len(F),R[0],len(rig['finishes']))
    packed=struct.pack('<II',len(V),len(F))+encode(V,np.r_[F,R.ravel()])
    file('studio.gz',packed)
    (A/'studio.json').write_text(json.dumps(rig,separators=(',',':')))
if __name__=='__main__':assemble()
