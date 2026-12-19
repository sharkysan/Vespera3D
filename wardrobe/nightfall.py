"""Re-cut the front of Nightfall down to the waist and fit the optional eye mask."""
import numpy as np
from scipy.ndimage import distance_transform_edt,gaussian_filter,map_coordinates
from looks import BLACK,patch,TAU

def refit(V,F,R,K,rig):
    # Discard the old projecting mask and nose studs. Preserve both ears.
    a,b=R[1,1],R[2,1]
    tris=F[a:b].reshape(-1,3)
    ears=tris[(V[tris,1]<370*12).all(1)].ravel()
    F=np.r_[F[:a],ears,F[b:]]
    R[2:,1]-=b-a-len(ears)
    # The lower front of the jacket is welded along x=0. Split its seam
    # so both halves can open, keeping the same UVs on all bordering faces.
    lo,begin=R[4];end,last=R[5]
    v=V[lo:end];x,y,z=v[:,:3].T/12
    side=(y>701)&(y<884)&(z>65)&(abs(x)<93)&(v[:,11]==1)
    mid=np.where(side&(x==0))[0]
    v[side,11]=np.where(x[side]>0,41,33)
    dup=v[mid].copy();dup[:,11]=41
    faces=F[begin:last].reshape(-1,3)
    right=x[faces-lo].sum(1)>0
    key=np.arange(len(v))+lo;key[mid]=np.arange(len(mid))+end
    faces[right]=key[faces[right]-lo]
    # Two original upper panels and the two piped edges also follow this seam.
    v[19827:26455,11]+=32
    v[26455:33083,11]+=40
    # Trace the slider from the centre front of the actual fitted suit.
    rail=rig['zipDepth']
    col=(abs(x)<.2)&(y>731)&(z>80)&(np.arange(len(v))<19827)
    th=np.argsort(y[col])
    def depth(h):
        return np.interp(h,y[col][th],z[col][th])
    rig['zipDepth']=rail+depth(np.arange(533+len(rail),923)).tolist()
    # Carry both banks of metallic teeth right to the lower stop.
    for start in (24335,30963):
        ix=np.arange(start,start+2120)
        h=y[ix]
        h2=h+np.maximum(0,h-701)*1.75
        d=np.interp(h2,np.arange(533,923),rig['zipDepth'])-np.interp(h,np.arange(533,923),rig['zipDepth'])
        v[ix,1]=np.rint(h2*12)
        v[ix,2]+=np.rint(d*12).astype('i2')
    F[last:]+=len(mid)
    V=np.vstack([V[:end],dup,V[end:]])
    K=np.r_[K[:end],K[lo+mid],K[end:]]
    R[5:,0]+=len(mid)
    for r in rig['sections']:
        if r[0]>=end:r[0]+=len(mid);r[1]+=len(mid)
    # Tuck the lower lining under the outer leather. The overlap used to
    # create a horizontal ledge at the side when viewed in three-quarter.
    t=np.clip((771-y)/44,0,1)
    weight=t*t*(3-2*t)*np.clip((z-25)/36,0,1)
    depth=weight*(3.7+29*np.minimum(1,abs(x)/120)**3)
    overlap=(np.arange(len(v))<19827)&(y>=727)&(t>0)
    V[lo:end,2][overlap]-=np.rint(12*depth[overlap]).astype('i2')
    return V,F,K

def domino(S,*heads):
    depth=np.full((105,153),-999.)
    for face in heads:
        x,y,z=face[:,:3].T/12
        m=(y>=370)&(y<=474)&(abs(x)<75)&(z>0)
        np.maximum.at(depth,(np.rint(y[m]-370).astype(int),np.rint(x[m]+76).astype(int)),z[m])
    depth=depth[tuple(distance_transform_edt(depth<0,return_distances=False,return_indices=True))]
    from scipy.ndimage import maximum_filter
    depth=gaussian_filter(maximum_filter(depth,3),3.7)
    def front(x,y):
        return map_coordinates(depth,[y-370,x+76],order=1,mode='nearest')+5.5
    s=S()
    for d in [-1,1]:
        def half(u,t):
            ca,sa=np.cos(TAU*u),np.sin(TAU*u)
            tip=np.maximum(ca,0)**6
            x=d*(31+ca*(21.5+9*t)+tip*t*3)
            y=420+sa*(10.7+11*t)*(1-.2*ca**2)-ca*(1.9+3*t)-tip*t*12
            return x,y,front(x,y)+.85*np.sin(t*np.pi)
        patch(s,half,104,11,1,BLACK)
    def bridge(u,t):
        x=7.7*(2*u-1)
        y=409+20*t+3*(1-(x/8)**2)
        return x,y,front(x,y)+1
    patch(s,bridge,25,16,1,BLACK)
    return s.array()
