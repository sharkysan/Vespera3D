"""Fit Blender Studio's realistic female base head (Dan Ulrich, CC0) to Vespera."""
from pathlib import Path
import struct,json
import numpy as np
from scipy.interpolate import PchipInterpolator
def read_glb():
    blob=(Path(__file__).parent/'assets'/'head.glb').read_bytes()
    assert blob[:4]==b'glTF'
    n=struct.unpack_from('<I',blob,12)[0]
    layout=json.loads(blob[20:20+n])
    def get(i):
        a=layout['accessors'][i]
        b=layout['bufferViews'][a['bufferView']]
        return np.frombuffer(blob,dtype={5126:'<f4',5123:'<u2'}[a['componentType']],count=b['byteLength']//(4 if a['componentType']==5126 else 2),offset=28+n+b['byteOffset']).reshape(-1,3)
    def part(i):return get(i)*[1000.,-1000.,1000.],get(i+2).astype('int32'),get(i+1)*[1.,-1.,1.]
    return part(0),part(6)
def smooth(v,a,b):
    t=np.clip((v-a)/(b-a),0,1)
    return t*t*(3-2*t)
def curve(v,*data):
    return PchipInterpolator(*np.array(data,float).T)(v)
def gauss(x,m,w):
    return np.exp(-((x-m)/w)**2)

def sculpture():
    # Portrait landmarks in the same coordinate system as the shoulder fit.
    for i,(p,f,n0) in enumerate(read_glb()):
        xx,yy,zz=p.T
        q=np.abs(xx)
        front=smooth(zz,35,88)
        nose=gauss(yy,60,20)*gauss(q,0,23)
        eye=gauss(yy,20,15)*gauss(q,36,28)
        mouth=gauss(yy,96,19)*gauss(q,0,41)
        x=xx*(.809+.065*eye+.117*mouth-.026*nose+.012*gauss(yy,68,31))
        y=curve(yy,[-104,305],[-60,340],[-13,388],[0,399],[19.7,421],[42,447],
                [54,461.5],[63,467],[70,473.3],[84,484.8],[96.5,491.2],
                [109,501.3],[122,510.6],[138,520.3],[152,531.7],[180,557])
        y-=6.45*gauss(q,29,13.5)*gauss(yy,98,17)*front
        y-=eye*.12*(q-37)
        # Orient the orbital rim and retain the original mesh's eye openings.
        offset=curve(yy,[-104,1],[-40,7.6],[-5,9.4],[13,8],[25,7],[42,3.8],
                   [55,1.4],[68,0],[80,-3.3],[90,-4.8],[109,-4.1],[125,-3],[141,-2.2],[160,0],[180,0])
        z=zz*.963+offset*front+1.5*eye+2.7*gauss(q,49,20)*gauss(yy,45,25)
        z-=5*gauss(yy,66,13)*gauss(q,27,14)
        z+=1.1*gauss(yy,105,6)*gauss(q,0,13)
        # Blend the bridge into a shorter rounded tip, soften the nostril
        # crease, and give the upper lip, cheek and chin independent slopes.
        z-=3.9*gauss(q,0,16)*gauss(y,453,21)*front
        z+=1.4*gauss(q,7,9)*gauss(y,457,6)*front
        z-=1.7*gauss(q,0,19)*gauss(y,485,9)*front
        z+=2.1*gauss(q,0,26)*gauss(y,517,14)*front
        z+=1.6*gauss(q,41,18)*gauss(y,448,19)*front
        y-=1.45*gauss(q,0,11)*gauss(y,464,7)*front
        # The hair and neck are independent objects. Keep the jaw, discard the caudal stump.
        z-=14*smooth(yy,135,167)*smooth(zz,90,18)
        v=np.array([x,y,z]).T
        keep=((z>4)&(y<534)&(y>308)) | ((z>37)&(y<539))
        if i:keep[:]=True
        faces=f[keep[f].all(1)]
        ids,inv=np.unique(faces.ravel(),return_inverse=True)
        v=v[ids];faces=inv.reshape(-1,3)
        t=v[faces]
        norms=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])
        if np.mean(np.sum(norms*n0[ids][faces[:,0]],axis=1))<0:
            norms*=-1;faces=faces[:,::-1]
        ns=np.zeros_like(v)
        for j in range(3):np.add.at(ns,faces[:,j],norms)
        ns=ns/np.maximum(1e-8,np.linalg.norm(ns,axis=1,keepdims=True))
        yield v,faces,ns
