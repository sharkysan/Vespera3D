"""Bake Sienna's jaw and audit expression blends.
Portions adapted from CharlieDreemur/Anyone3D, scripts/oral.py and scripts/head.py.
Copyright (c) 2026 CharlieDreemur. MIT license in ../assets/ANYONE3D-LICENSE.txt.
"""
from pathlib import Path
import numpy as np
import gzip,sys
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra

def _smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)



def _jaw(p, seam, up, side, gap):
    # A softly hinged mandible with a small posterior glide. The lips roll
    # apart at centre and both branches meet continuously at the corners.
    x, y, z = p.T
    left, right = x[up[[0, -1]]]
    width = right - left
    u = (2*x - left - right) / width
    h = ((z - np.interp(x, *seam.T)) / width).astype(np.float32)
    depth = np.median(y[up[abs(u[up]) < .18]])
    d = (y - depth) / width
    region = _smooth(1.45, .42, d) * _smooth(2.8, 1.0, abs(u)) * _smooth(-1.9, -.87, h)
    inside = np.maximum(0, 1 - u*u)
    # Rounded aperture with finite derivative at the commissures. Gather
    # both corners inward as the mandible drops.
    aperture = inside * (1.05/(.05+inside))**.21
    lip = np.exp(-(h/.30)**2 - (np.maximum(abs(u)-.88, 0.)/.48)**2)
    lower = (side == -1) | ((side == 0) & (h < 0))
    hinge = _smooth(.01, -.42, h)
    # Shared envelope below the lips prevents a seam extending into the cheek.
    mandible = .74 * hinge
    lift = .26 * _smooth(.33, .016, h)
    corner = -.18*lip*(1-inside)
    dz = np.where(lower, -mandible - (.74 - mandible)*aperture, lift*aperture) + corner
    shift = np.zeros_like(p)
    shift[:, 0] = -.20*u*lip
    shift[:, 1] = -.19*dz + .07*hinge
    shift[:, 2] = dz
    shift *= (gap * region)[:, None]
    return shift, float(depth)


def _stabilize(p, shift, tri, side):
    """Protect narrow scanner triangles through the entire linear key travel."""
    moving = np.any(shift, axis=1)
    all_tri = tri
    tri = tri[moving[tri[:, 0]] | moving[tri[:, 1]] | moving[tri[:, 2]]]
    # Signed area is a quadratic. Bound its midpoint Bernstein coefficient
    # and endpoint value separately, so the whole polynomial stays positive.
    def corrections(faces):
        a = p[faces].astype(float)
        b = a + shift[faces]
        n = np.cross(a[:, 1]-a[:, 0], a[:, 2]-a[:, 0])
        area = np.linalg.norm(n, axis=1)
        n /= np.maximum(1e-20, area[:, None])
        m = np.cross(b[:, 1]-b[:, 0], b[:, 2]-b[:, 0])
        end = (m*n).sum(1)
        mid = .5 * ((np.cross(b[:, 1]-b[:, 0], a[:, 2]-a[:, 0]) +
                     np.cross(a[:, 1]-a[:, 0], b[:, 2]-b[:, 0])) * n).sum(1)
        bad = (area > 1e-14) & (np.minimum(mid, end) < .08 * area)
        if not bad.any():
            return None
        # Gradient of twice the area is opposite edge crossed with rest normal.
        middle = (mid[bad] < end[bad])[:, None, None]
        q = np.where(middle, .5*a[bad], b[bad])
        grad = np.cross(q[:, [1, 2, 0]] - q[:, [2, 0, 1]], n[bad, None, :])
        deficit = .14*area[bad] - np.minimum(mid, end)[bad]
        step = deficit / np.maximum((grad**2).sum((1,2)), 1e-20)
        return faces[bad], grad * step[:, None, None]

    aliases = None
    for _ in range(36):
        fixes = [r for i in range(0, len(tri), 80000)
                 if (r := corrections(tri[i:i+80000])) is not None]
        if not fixes:
            return
        if aliases is None:
            # Texture duplicates move together except on the split lip.
            _, groups = np.unique(np.column_stack((p, side)), axis=0, return_inverse=True)
            aliases = groups.ravel()
        bad = np.vstack([r[0] for r in fixes])
        move = np.vstack([r[1] for r in fixes])
        changed, ix = np.unique(aliases[bad], return_inverse=True)
        delta = np.zeros((len(changed), 3))
        np.add.at(delta, ix.ravel(), move.reshape(-1, 3))
        delta /= np.bincount(ix.ravel())[:, None]
        selected = np.flatnonzero(np.isin(aliases, changed))
        shift[selected] += delta[np.searchsorted(changed, aliases[selected])]
        # Only triangles sharing a corrected vertex can need another pass.
        moving.fill(False)
        moving[selected] = True
        tri = all_tri[moving[all_tri].any(1)]




def audit(p, faces, a, b):
    """Projected signed area at intermediate and mixed key weights."""
    def normal(points):
        x,y,z = (points[index] for index in faces.T)
        return np.cross(y-x,z-x)
    rest=normal(p)
    valid=(rest**2).sum(1)>1e-12
    report={}
    for i,j in [(1,0),(.5,0),(0,.25),(0,.5),(0,.75),(0,1),(.5,.5),(1,1)]:
        posed=normal(p+a*i+b*j)
        report[f'{i:g}/{j:g}']=int((valid & ((posed*rest).sum(1)<=0)).sum())
    return report

def main(directory):
    # Freeze the original Sienna mesh in millimetres. The two inner lip
    # boundaries already exist, so preserve the UV layout and vertex order.
    v=np.fromfile(directory/'ev','<f4').reshape(-1,13)[:41499,:3].astype(float)
    f=np.fromfile(directory/'ef','<u4').reshape(-1,3)
    f=f[(f<41499).all(1)].astype(int)
    xyz=v[:,[0,2,1]]*[1,-1,-1]
    x,y,z=xyz.T
    # Measure geodesic distances along the opposing inner rims to classify
    # vertices even where the two lips nearly touch in neutral.
    seam=np.array([[-25,-465.5],[-16,-466.4],[-6,-466.7],[0,-467.1],[6,-466.6],[16,-466.3],[25,-465.1]])
    landmarks=np.stack([seam[:,0],-103+.021*seam[:,0]**2,seam[:,1]],axis=1)
    up=np.array([np.linalg.norm(xyz-r,axis=1).argmin() for r in landmarks])
    edges=np.unique(np.sort(np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[0,2]]]),axis=1),axis=0)
    left,right=edges.T
    cost=np.linalg.norm(xyz[left]-xyz[right],axis=1)
    graph=coo_matrix((cost,(left,right)),shape=(len(v),len(v))).tocsr()
    def distance(pt):
        return dijkstra(graph,directed=False,indices=np.linalg.norm(xyz-pt,axis=1).argmin())
    top,bottom=distance([0,-106,-465]),distance([0,-105,-471])
    side=np.where(top<bottom,1,-1)
    side[(np.abs(z+467)>14)|(np.abs(x)>25)|(y>-84)]=0
    jaw,_=_jaw(xyz,seam,up,side,6.25)
    jaw=jaw[:,[0,2,1]]*[1,-1,-1]
    # The body has a separate throat. Lock the neck and temple borders.
    jaw*=(_smooth(53,81,-y)*_smooth(509,494,-z)*_smooth(428,447,-z))[:,None]
    # Blend the two lips into one continuous motion field at the corners.
    distance=np.abs(x)
    w=_smooth(16.,21.2,distance)*_smooth(34.,25.,distance)*_smooth(17.,5.,np.abs(z+466))*_smooth(72.,87.,-y)
    guide=np.stack([-1.08*np.sign(x),1.2+.12*(-z-466),-.33-.036*(-z-466)],axis=1)
    jaw+=(guide-jaw)*w[:,None]
    smile=np.fromfile(directory/'Smile','<i2').reshape(-1,3)[:len(v)]/192
    print('Before',audit(v,f,smile,jaw))
    _stabilize(v,jaw,f,side)
    packed=np.rint(jaw*1536).astype('<i2')
    bundle=[packed.tobytes()]
    for i in ['Smile','Surprise','Smirk','Focus','Concern']:
        key=np.fromfile(directory/i,'<i2').reshape(-1,3)[:len(v)]/192
        original=key.copy()
        for _ in range(3):
            _stabilize(v,key,f,side)
            total=key+packed/1536
            _stabilize(v,total,f,side)
            key=total-packed/1536
        adjustment=np.rint((key-original)*8192).astype('<i2')
        bundle.append(adjustment.tobytes())
        report=audit(v,f,original+adjustment/8192,packed/1536)
        print(i, report)
        if any(report.values()): raise ValueError("Unstable expression "+i)
    assert np.isfinite(jaw).all() and np.abs(jaw).max()<10
    Path('wardrobe/assets/jaw.gz').write_bytes(gzip.compress(b"".join(bundle),9,mtime=0))
if __name__=='__main__':main(Path(sys.argv[1]))
