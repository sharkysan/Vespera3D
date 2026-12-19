"""Cut fitted swim separates and add the masquerade accessories."""
import numpy as np
from scipy.interpolate import LinearNDInterpolator,NearestNDInterpolator
from scipy.ndimage import gaussian_filter,map_coordinates
from math import pi
sin,cos=np.sin,np.cos

def collection(V,F,R,K,rig,Surface):
    def group(i):
        start,begin=R[i-1];end,last=R[i]
        return V[start:end].copy(),F[begin:last].astype(int)-start,K[start:end]
    # Interpolate a radial distance table on the rib cage. Each panel and
    # its piping use this same metric, including at the wraparound seam.
    torso,_,_=group(7)
    x,y,z=torso[:,:3].T/12
    sel=(y>540)&(y<921);r=np.hypot(x,z)[sel]
    a=np.arctan2(x,z)[sel];y=y[sel]
    points=np.c_[np.r_[a-2*pi,a,a+2*pi]*100,np.tile(y,3)]
    a,y=np.meshgrid(np.linspace(-pi,pi,451),np.arange(558,921))
    table=LinearNDInterpolator(points,np.tile(r,3))(a*100,y)
    valid=np.isfinite(table)
    if not valid.all():table[~valid]=NearestNDInterpolator(points,np.tile(r,3))(a[~valid]*100,y[~valid])
    table=gaussian_filter(table,(1,1.35))
    def wrap(a,y,e=4):
        r=map_coordinates(table,[y-558,((a+pi)%(2*pi))*225/pi],order=1,mode='nearest')+e
        return r*sin(a),y,r*cos(a)
    from looks import choker,shirt,lower,shoes,pigtails,tails
    for eve in [False,True]:yield choker(Surface,eve)
    for look in [3,4]:yield lower(group,Surface,look)
    for look in [3,4]:yield shirt(Surface,wrap,look)
    def flower(s,x,y,z,r,sw):
        for j in range(6):
            def petal(u,t):
                a=j*pi/3+(.48+.08*t)*sin(2*pi*u)
                d=(.04+.93*t)*r
                return x+d*cos(a),y+d*sin(a),z+r*(.25*sin(t*pi)+.065*cos(2*pi*u))
            s.patch(petal,12,9,7,sw)
        s.jewel(x,y,z+.22*r,r*.26,r*.26,r*.21,2,0)
    for h in range(4):
        s=Surface()
        if h==0:
            for d in [-1,1]:
                for j in range(3):
                    flower(s,d*(74+j*9),343+j*18,78-j*5,23-j*3,3)
                for j in range(3):
                    def stem(u,t):
                        r=sin(pi*t)**.62*(10-j*2)+.16
                        return d*(72+12*j+t*(15+17*j))+r*cos(u*2*pi),348-t*(85-14*j),43+13*t+r*sin(u*2*pi)
                    s.patch(stem,14,22,1,4)
            for j in range(13):
                a=(j-6)*.104;s.jewel(132*sin(a),372-26*abs(a),116*cos(a),3.6,3.6,3,2,0)
            s.jewel(0,381,115,6,10,4,9,3)
        if h==1:
            def brim(u,t):
                a=2*pi*u;r=74+163*t
                return r*sin(a),338+17*t*sin(3*a)-15*t*cos(a)-12*t*t,r*cos(a)
            def cone(u,t,e=0):
                r=126*(1-t)**1.27+.2+e
                return 145*t**3+r*sin(2*pi*u),335-193*t+68*t**6+5*cos(2*pi*u),r*cos(2*pi*u)-38*t
            s.patch(brim,132,18,7,4)
            s.patch(lambda u,t:brim(u,.977+t*.024),132,3,2,0)
            s.patch(cone,80,32,7,4)
            s.patch(lambda u,t:cone(u,t*.152,3),80,7,7,2)
            for j in range(15):
                a=j*2*pi/15;s.jewel(119*sin(a),321,119*cos(a)-2,4,4,4,2,0)
            s.jewel(0,321,121,15,15,6,2,0);s.jewel(0,321,127,11,11,4,9,2)
        if h==2:
            for i in [-1,1]:
                for j in range(6):
                    s.jewel(i*(74+j*6),346+j*9,90-j*5,6,11,6,2,0)
                flower(s,i*83,369,93,21,1)
            for j in range(19):
                a=(j-9)*.088;s.jewel(114*sin(a),371-33*abs(a),112*cos(a),3,3,3,2,0)
            s.jewel(0,376,112,6,10,4,9,1)
        if h==3:
            flower(s,-86,358,90,39,3);flower(s,-102,396,76,23,5);flower(s,-65,329,91,22,3)
        yield s.array()
    for look in [5,6]:yield shirt(Surface,wrap,look)
    for coral in [False,True]:
        s=Surface()
        fabric=3 if coral else 1
        def cup(u,t,side,e=4.6):
            a=.014+1.60*u
            upper=669+57*(1-np.exp(-7*(u-.406)**2))+12*u
            if coral:upper+=10*cos(u*2*pi)*.65+8
            lower=781+20*sin(pi*u)+7*cos(pi*u)
            return wrap(a*side,upper+(lower-upper)*t,e)
        def back(u,t,e=4):
            return wrap(pi/2+u*pi,726+9*sin(pi*u)+t*53,e)
        s.patch(back,124,16,7,fabric)
        for h in [0,.925]:s.patch(lambda u,t:back(u,h+.075*t,5.6),124,3,2 if not coral else 7,5 if coral else 0)
        for side in [-1,1]:
            s.patch(lambda u,t:cup(u,t,side),94,48,7,fabric)
            for h in [0,.965]:s.patch(lambda u,t:cup(u,h+t*.038,side,6.4),94,3,2 if not coral else 7,0 if not coral else 5)
            if coral:
                def frill(u,t):
                    x,y,z=cup(u,0,side,6+3*sin(u*62)+t*(9+6*cos(u*62)))
                    return x,y-3+t*(18+5*sin(62*u)),z
                s.patch(frill,144,10,7,3)
                s.patch(lambda u,t:frill(u,.89+.11*t),144,2,7,5)
            def strap(u,t):
                a=(.575+(.16 if coral else .18)*u)*(1-t)+(.76 if coral else -.76)*t
                return wrap(side*a,683-116*t,5)
            s.patch(strap,6,64,7,fabric)
            def shoulder(u,t):
                a=.72+.15*u+1.65*t
                return wrap(a*side,571+9*sin(pi*t)+23*t,5)
            s.patch(shoulder,6,53,7,fabric)
            s.patch(lambda u,t:wrap(side*(2.37+.14*u-.10*t),590+156*t,5),6,54,7,fabric)
        s.patch(lambda u,t:wrap((u-.5)*.24,722+62*t,6),16,18,7,fabric)
        if coral:flower(s,0,746,135,17,5)
        else:
            s.jewel(0,741,126,12,15,6,2,0);s.jewel(0,741,131,8,11,4,9,1)
            for j in range(9):s.jewel(0,756+j*5,124-j,2.6,2.6,2.6,2,0)
        # Copy the independently skinned arm geometry, keeping the ten finger chains.
        pv,pf,pk=s.array();va,fa,ka=group(6)
        cut=240027-216380
        start=len(pv)
        x,y,z=va[:,:3].T/12
        bare=(y>667)&(y<1106)&(ka==0)
        va[bare,8:10]=np.array([2215,3390])*9
        va[bare,10]=np.rint(32767*np.clip((y[bare]-679)/31,0,1))
        va[bare,11]=0
        arms=(va[cut:],fa.reshape(-1,3)[(fa.reshape(-1,3)>=cut).all(1)].ravel()-cut,ka[cut:],R[5,0]+cut,0)
        yield (np.vstack([pv,va[cut:]]),np.r_[pf,fa.reshape(-1,3)[(fa.reshape(-1,3)>=cut).all(1)].ravel()-cut+start],np.r_[pk,ka[cut:]],R[5,0]+cut,start)
    for coral in [False,True]:
        # Texture the continuous fitted leggings mesh with a new two-piece
        # chart. Use a separate material island for each side of the seam.
        v,f,k=group(9)
        f=f.reshape(-1,3)
        f=f[((f<9945)|(f>=10176)).all(1)].ravel()
        x,y,z=v[:,:3].T/12
        top=(973 if coral else 959)+42*(1-np.minimum(abs(x)/152,1))**1.2
        bottom=top+(131 if coral else 147)*np.maximum(0,1-abs(x)/154)**1.65+31+14*(z<0)
        p=(y-top)/(bottom-top)
        p=np.where((y>1109)&(abs(x)<11),np.where(y>1145,1.11,np.minimum(p,.91)),p)

        # A continuous printed edge on both surfaces avoids stairsteps in the piping.
        # The ankle and thigh share a consistent skin and cuff boundary.
        v[:,6]=np.rint((1510+(370 if coral else 0)+np.clip((x+175)*.93,0,329))*9)
        v[:,7]=np.rint((3640+np.clip(p,-.41,1.35)*300)*9).astype('i2')
        v[:,8:10]=np.array([2160,3390])*9
        v[:,10:]=0
        k=np.zeros(len(v),dtype=int)
        v[:,8:10]=v[:,6:8]
        fabric=((p>0)&(p<1))
        # In the shader and GLB a triangle must have one pigment index.
        # Duplicate shared boundary vertices rather than interpolating dyes.
        mask=fabric[f.reshape(-1,3)].sum(1)>=2
        sel=f.reshape(-1,3)[mask]
        kept,ind=np.unique(sel.ravel(),return_inverse=True)
        f=np.r_[f.reshape(-1,3)[~mask].ravel(),ind.ravel()+len(v)]
        k=np.r_[k,np.full(len(kept),7)]
        v=np.vstack([v,v[kept]])
        # Ties at the high hip and a short rippled wrap for the coral suit.
        s=Surface()
        for sign in [-1,1]:
            for j in range(2):
                def loop(u,t):
                    a=2*pi*t
                    return sign*(143+31*sin(pi*t)+5*cos(u*2*pi)),975+(-1)**j*12*sin(a)+5*sin(2*pi*u),66+11*sin(pi*t)-15*j
                s.patch(loop,8,28,7,3 if coral else 1)
            s.jewel(144*sign,975,67,9,10,8,2,0)
        if coral:
            def wrapskirt(u,t):
                a=.65+4.75*u+.52*t
                r=172+49*t+6*sin(u*51)*t
                return r*sin(a),971+t*(128+36*cos(pi*2*u)+9*sin(51*u)),(r-22)*cos(a)-9
            s.patch(wrapskirt,142,27,7,3)
            s.patch(lambda u,t:wrapskirt(u,.96+.04*t),142,3,7,5)
        sv,sf,sk=s.array()
        yield np.vstack([v,sv]),np.r_[f,sf+len(v)],np.r_[k,sk]
    v,f,k=group(13)
    f=f.reshape(-1,3)
    f=f[(((f%5310)<1575)|((f%5310)>=1919)).all(1)].ravel()
    x,y,z=v[:,:3].T/12
    # Wraparound gold ankle and calf bands on short leather shoes.
    bare=y<1630
    strap=bare&(y>1610)
    for mask,u,j in [(bare&~strap,2215,0),(strap,2070,2)]:
        v[mask,6:10]=np.array([u,3390,u,3390])*9;v[mask,10:]=0;k[mask]=j
    # Stitch a pair of criss-cross straps to the boot cuffs.
    s=Surface()
    for sign in [-1,1]:
        def tie(u,t):
            a=2*pi*u*2
            return sign*(99+58*cos(a)),1587+35*u+9*t,55*sin(a)-10
        s.patch(tie,110,4,2,0)
    sv,sf,sk=s.array()
    yield np.vstack([v,sv]),np.r_[f,sf+len(v)],np.r_[k,sk]
    yield lower(group,Surface,5)
    # A gathered ponytail, ribbon and individual loose tendrils.
    s=Surface()
    for j in range(35):
        phase=j*2.39996;offset=np.sqrt(j/35.)
        def lock(u,t):
            angle=2*pi*u+.52*sin(t*11+phase)
            a=phase+t*2.8
            r=(13 if j<24 else 6.8)*(1-t**3)**.68+.15
            d=offset*(23+28*sin(t**.6*pi))*(1-.51*t*t)
            h=t*(322+54*cos(j*2.3))
            return (d*cos(a)+r*cos(angle)+26*sin(t*5)*t+sin(t*12+phase)*t*11,
                332-29*sin(t*5.4)+h*.88+r*sin(angle)*(1-t)**5,
                -103-97*(1-np.exp(-t*9))+t*42+d*sin(a)+r*sin(angle)+8*t*sin(15*t+phase))
        start=len(s.v)
        s.patch(lock,9,55,4,1)
        for n in range(start,len(s.v)):
            u=(n-start)%10/9;t=((n-start)//10)/55
            # Same dark, fine hair sample across locks regardless of hair dye.
            s.v[n][6:10]=np.array([1456+u*42,3340+140*t,1456+u*42,3340+140*t])*9
    s.patch(lambda u,t:((33+6*t)*cos(2*pi*u),327+(29+6*t)*sin(2*pi*u),-103-22*t),40,7,2,0)
    yield s.array()

    for look in [3,4]:yield shoes(group,Surface,look)
    yield pigtails(Surface)
    yield tails(Surface)
    yield arms
    yield lower(group,Surface,6)
    for look in [5,6,8]:yield shoes(group,Surface,look)
