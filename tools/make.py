from suit import *
import sys, json, time, gzip, struct
t0=time.time()
def bake(p,f,n,k,rays=16):
 # Cosine-weighted occlusion from actual surrounding forms. Distances are in mm.
 scene=EmbreeScene();mesh=TriangleMesh(scene,p.astype('f'),f.astype('i'))
 a=one(np.cross(n,[.48,.604,.624]));b=np.cross(n,a)
 q=np.zeros(len(p))
 delta=rng.random(len(p))*2*pi
 radius=V(*p.T)
 origins=(p+n*.31).astype('f')
 for i in range(rays):
  angle=2.399963*i+delta
  r=sqrt((i+.5)/rays)
  d=(a*cos(angle[:,None])+b*sin(angle[:,None]))*r+n*sqrt(1-r*r)
  t=scene.run(origins,d.astype('f'),query='DISTANCE')
  q+=clip(1-t/118,0,1)**2
 ao=q/rays
 for _ in range(3):
  cnt=np.bincount(f.ravel(),minlength=len(p))
  adj=np.bincount(f.ravel(),np.repeat(ao[f].mean(1),3),minlength=len(p))/maximum(1,cnt)
  ao=ao*.2+adj*.8
 return ao
p=dress()
eyeslashes()
collar(p)
piping(p)
shoes()
if 'hair' in sys.argv:
 from groom import style
 style()
if 'horns' in sys.argv:
 from crown import crown
 crown()
names,p,f,n,c,k,uv=combine()
print('Built',len(p),len(f),names,round(time.time()-t0,1),flush=True)
assert np.isfinite(p).all() and abs(p).max()<2000
samples=32 if 'final' in sys.argv else 6
ao=bake(p,f,n,k,samples)
print('Baked',round(time.time()-t0,1),flush=True)
# Store quantised attributes in column order. One unit is 1/32 mm.
attrs=np.column_stack((p*32, n*32767, c, k, uv*30000, ao*2000))
assert (abs(attrs)<32768*2).all()
attrs[:,1]-=26000
assert abs(attrs).max()<32768
head=json.dumps(names).encode()
blob=struct.pack('<III',len(p),f.size,len(head))+np.round(attrs).astype('<i2').T.tobytes()+np.diff(f.ravel(),prepend=0).astype('<i4').tobytes()+head
(root/'cache/study.dat').write_bytes(blob)
(root/'cache/study.gz').write_bytes(gzip.compress(blob,compresslevel=7,mtime=0))
