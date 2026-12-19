"""Interchangeable costume meshes. Coordinates are in the wardrobe's bind pose."""
import numpy as np
from math import pi
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter1d
sin,cos=np.sin,np.cos
TAU=2*pi
RED,NAVY,IVORY,BLACK,GOLD,SILVER,VIOLET,WINE,TEAL,CORAL,SKIN=range(11)
def paint(a,b):
    a,b=np.broadcast_arrays(a,b)
    return np.column_stack([1440+a.ravel(),1100+b.ravel()])*9
def patch(s,fn,n,m,kind,cloth,tex=None):
    j=len(s.v)
    s.patch(fn,n,m,kind,0)
    u,t=np.meshgrid(np.linspace(0,1,n+1),np.linspace(0,1,m+1))
    if tex is not None:uv=paint(*tex(u,t))
    else:uv=paint(98*cloth+7+84*u,460+180*t)
    for k,coord in enumerate(uv,j):s.v[k][6:10]=np.tile(coord,2)
def bead(s,x,y,z,r,h,kind,c):
    def pos(u,t):
        return x+r*sin(t*pi)*sin(u*TAU),y+h*cos(t*pi),z+r*sin(t*pi)*cos(u*TAU)
    patch(s,pos,10,6,kind,c)
def tube(s,path,radius,cloth,kind=7,n=10,m=35,tex=None):
    t=np.linspace(0,1,m+1)
    C=np.stack(np.broadcast_arrays(*path(t)),axis=-1)
    def unit(v):return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-8)
    direction=unit(np.gradient(C,axis=0))
    ref=np.array([0.,0.,1.]) if np.max(abs(direction[:,2]))<.98 else np.array([0.,1.,0.])
    X=unit(np.cross(direction,ref));Z=np.cross(X,direction)
    def fn(u,t):
        a=TAU*u[:,:,None]
        r=radius(t) if callable(radius) else np.full_like(t,radius)
        p=C[:,None,:]+r[:,:,None]*(X[:,None,:]*cos(a)+Z[:,None,:]*sin(a))
        return p[:,:,0],p[:,:,1],p[:,:,2]
    patch(s,fn,n,m,kind,cloth,tex)
def choker(S,eve):
    s=S()
    def band(u,t):
        a=TAU*(u-.5)
        return (48+2*t)*sin(a),535+21*t,(57+2*t)*cos(a)+4
    patch(s,band,100,7,1 if eve else 2,BLACK if eve else GOLD)
    if eve:
        for j in range(-4,5):
            a=j*.3
            bead(s,50*sin(a),545,4+60*cos(a),3.1,3.2,2,SILVER)
        bead(s,0,556,66,6,9,9,VIOLET)
    else:
        patch(s,lambda u,t:(51*sin((u-.5)*1.68),536+18*t,5+59*cos((u-.5)*1.68)),52,9,3,0,lambda u,t:(901+164*u,788+61*t))
        for sign in [-1,1]:
            for i in range(3):bead(s,sign*(40+3*i),546,42-i*8,3,6,2,GOLD)
    return s.array()
def shirt(S,wrap,look):
    s=S()
    if look==3:
        def knit(u,t,rear=False):
            a=(u-.5)*pi+(pi if rear else 0)
            y0=570+12*cos(a)
            y=y0+(838-y0)*t+3*cos(7*a)*t**6
            ripple=(2.0*sin(y*.22+a*5)+1.5*cos(y*.17-a*11))*t**5
            x,_,z=wrap(a,y,6+ripple+5*t**9)
            if not rear:z+=9*np.exp(-(x/31)**2-((y-738)/52)**2)
            return x,y,z
        def graphic(u,t):
            x,y,z=knit(u,t)
            return 245+np.clip(x*2.1,-238,238),np.clip((y-565)*1.59,8,439)
        patch(s,knit,126,68,7,0,graphic)
        patch(s,lambda u,t:knit(u,t,True),98,48,7,0,lambda u,t:(11+21*u,9+427*t))
        patch(s,lambda u,t:wrap((u-.5)*TAU,569+12*cos((u-.5)*TAU)+7*t,8),96,4,7,RED)
        for j in [0,5]:
            patch(s,lambda u,t:wrap((u-.5)*TAU,826+j+2*t+2*cos(u*TAU*7),12),110,2,7,IVORY)
        def sash(u,t):
            a=.88+.16*u+.24*t
            return wrap(a,585+249*t,12+4*t**8)
        patch(s,sash,8,70,1,BLACK)
        for t in [.15,.28,.39,.86]:
            x,y,z=sash(np.array([.5]),np.array([t]))
            bead(s,x[0]+2,y[0],z[0]+2,3,3,2,GOLD)
    elif look==4:
        # Vinyl bodice, double straps, connected choker and open bolero.
        def bustier(u,t,extra=0):
            a=TAU*(u-.5)
            y0=689+36*np.exp(-(a/.26)**2)-23*np.exp(-((abs(a)-.715)/.37)**2)+19*(1-cos(a))
            y1=783+17*sin(a*2)**2+10*(1-cos(a))
            return wrap(a,y0+(y1-y0)*t,7+extra)
        patch(s,bustier,152,39,1,0,lambda u,t:(901+167*np.clip((u-.33)*3,0,1),662+107*t))
        for h in [.015,.94]:
            patch(s,lambda u,t:bustier(u,h+.052*t,1.6),152,3,1,BLACK)
        for d in [-1,1]:
            def jacket(u,t):
                a=d*(.91+.063*cos(pi*t)+u*(pi-.91-.063*cos(pi*t)))
                return wrap(a,575+224*t,12+4*sin(53*t+11*u)*t)
            patch(s,jacket,56,43,3,SILVER,lambda u,t:(790+92*u,663+219*t))
            patch(s,lambda u,t:wrap(d*(.825+.15*u+.066*cos(pi*t)),573+226*t,17),7,48,1,BLACK)
            patch(s,lambda u,t:wrap(d*(.38+.33*t+.078*u),557+139*t,7.6),4,32,1,BLACK)
            patch(s,lambda u,t:wrap(d*(.54*t+.056*u),639-48*t,8),5,25,1,BLACK)
            patch(s,lambda u,t:wrap(d*(.68*t+.055*u),638+38*t,9),4,33,1,BLACK)
            bead(s,d*37,596,80,3,3,2,SILVER)
        patch(s,lambda u,t:wrap((u-.5)*.073,637+276*t,6),5,72,1,BLACK)
        for h,z in [(641,105),(712,131),(791,115)]:bead(s,0,h,z,5,7,2,SILVER)
    else:
        witch=look==6
        def body(u,t,e=0):
            a=TAU*(u-.5)
            start=(612+31*cos(a)+24*sin(a)) if witch else (673+47*np.exp(-(a/.27)**2)-21*np.sin(2*a)**2)
            end=(803+26*cos(2*a)) if witch else (911+28*cos(3*a))
            return wrap(a,start+(end-start)*t,7+e)
        patch(s,body,136,60,7,VIOLET if witch else WINE)
        for h in [0,.955]:
            patch(s,lambda u,t:body(u,h+.045*t,2),128,4,2,GOLD if witch else BLACK)
        for d in [-1,1]:
            if witch:
                patch(s,lambda u,t:wrap(d*(.67+.17*u),574+94*t,7),7,31,7,BLACK)
                for j in [0,1,2]:
                    def streamer(u,t):
                        return wrap(d*(.03+.033*u+1.55*t),754-22*j-84*t+27*sin(pi*t),10)
                    patch(s,streamer,3,43,2,GOLD)
                for j in range(4):
                    bead(s,d*(28+19*j),777-6*j,145-6*j,3.7,5.7,2,GOLD)
            else:
                for a in [.24,.68,1.17,1.56,2.2,2.74]:
                    patch(s,lambda u,t:body(.5+d*(a+.055*u-.09*sin(t*pi))/TAU,t,3),3,40,1,BLACK)
                for i in range(6):
                    patch(s,lambda u,t:wrap(d*((t-.5)*.44+.024*u),745+26*(i+t),14),3,22,7,RED)
                    xx,yy,zz=wrap(np.array([.225*d]),np.array([746+i*26]),13)
                    bead(s,xx[0],yy[0],zz[0],3.2,3.2,2,GOLD)
        if witch:
            bead(s,0,733,136,13,20,2,GOLD);bead(s,0,734,145,9,14,9,VIOLET)
        else:
            def collar(u,t):
                a=pi+(u-.5)*4.25;r=69+57*(1-t)+33*t*t
                return r*sin(a),620-t*(132+32*cos(8*a)),r*cos(a)-8
            patch(s,collar,92,12,7,WINE)
            patch(s,lambda u,t:collar(u,.938+.065*t),92,3,1,BLACK)
            patch(s,lambda u,t:wrap((u-.5)*TAU,544+t*17,3),72,5,1,BLACK)
            bead(s,0,576,72,12,19,2,GOLD);bead(s,0,576,78,8,14,9,RED)
    # Sleeve and wrist components have their own arm weights.
    arm=len(s.v)
    for d in [-1,1]:
        if look in (3,4,6):
            def sleeve(u,t):
                a=TAU*u
                ease=sin(np.minimum(1,t*(4.5 if look==4 else 2.15))*pi/2)**.63
                if look==3:
                    y=586+122*t-21*sin(a)*t;r=(56+5*t)*ease
                elif look==4:
                    y=572+313*t-8*sin(a)*t;r=(58+11*sin(t*pi)+8*sin(49*t+3*a)*t+6*cos(a*5)*t)*ease
                else:
                    y=602+180*t;r=(62+24*sin(pi*t))*ease
                return d*(153+18*t+r*sin(a)),y,-34+(r+7*ease)*cos(a)
            if look==3:
                patch(s,sleeve,58,34,7,0,lambda u,t:(9+24*u,10+229*t))
            elif look==4:
                patch(s,sleeve,56,55,3,SILVER,lambda u,t:(792+91*u,662+225*t))
            else:patch(s,sleeve,56,33,7,VIOLET)
            def cuff(u,t):
                x,y,z=sleeve(u,.92+.08*t)
                return x+2*d*sin(TAU*u),y,z+2*cos(TAU*u)
            patch(s,cuff,56,4,2 if look==6 else 7,{3:IVORY,4:BLACK,6:GOLD}[look])
        def wrist(u,t):
            a=TAU*u
            return d*(202+(38-2*t)*sin(a)),1020+47*t,7+10*t+(44-3*t)*cos(a)
        patch(s,wrist,40,7,1 if look in (3,5) else 3,[BLACK,NAVY,WINE,VIOLET][look-3])
        for j in [0,.9]:
            patch(s,lambda u,t:wrist(u,j+.1*t),40,2,2,GOLD if look!=4 else SILVER)
        for j in range(12):
            a=j*TAU/12
            bead(s,d*(202+38*sin(a)),1033+19*(j%2),11+44*cos(a),4.6,6,2,SILVER if look==4 else GOLD)
    return (*s.array(),arm)

def combine(v,f,k,s):
    if not s.v:return v,f,k
    a,b,c=s.array()
    return np.vstack([v,a]),np.r_[f,b+len(v)],np.r_[k,c]

def seams(v,faces,*cuts):
    """Split crossing triangles once per edge, before assigning textile islands."""
    # Use the same interpolated position and normal on both sides of the hem.
    v=v.astype(float)
    f=faces.reshape(-1,3)
    for cut in cuts:
        distance=cut(*list(v[:,:3].T/12))
        pos=distance[f]>=0
        active=np.flatnonzero(np.any(pos,1)&~np.all(pos,1))
        if not len(active):continue
        g=pos[active]
        alone=(g!=(g.sum(1)>1)[:,None]).argmax(1)
        a,b,c=f[active[:,None],(alone[:,None]+np.arange(3))%3].T
        edge,inv=np.unique(np.sort(np.vstack([np.c_[a,b],np.c_[a,c]]),1),axis=0,return_inverse=True)
        u,w=edge.T
        frac=(distance[u]/(distance[u]-distance[w]))[:,None]
        l,r=(inv.reshape(2,-1)+len(v))
        v=np.vstack([v,v[u]+(v[w]-v[u])*frac])
        f[active]=np.c_[a,l,r]
        f=np.vstack([f,np.c_[l,b,c],np.c_[l,c,r]])
    return v,f

def lower(group,S,look):
    v,f,k=group(9)
    f=f.reshape(-1,3)
    f=f[((f<9945)|(f>=10176)).all(1)]
    s=S()
    def edges(x,y,z):
        top=950+29*(1-np.minimum(abs(x)/154,1))**2
        hem=1054+104*np.maximum(0,1-abs(x)/151)**1.46+13*(z<0)
        return (y-top)/(hem-top)
    if look==3:
        v,f=seams(v,f,edges,lambda x,y,z:edges(x,y,z)-1)
    else:
        levels={4:[1097,1149,1164,1177,1185,1188],5:[1097,1147],6:[1097,1208]}[look]
        cuts=[lambda x,y,z,h=h:y-h for h in levels]
        if look==4:
            cuts.extend([lambda x,y,z,w=w:abs(x)-w for w in [77,95]])
        v,f=seams(v,f,*cuts)
    x,y,z=v[f,:3].mean(1).T/12
    if look==3:
        p=edges(x,y,z);cloth=(p>=0)&(p<=1)
    else:
        cloth=y<1097
        if look==4:
            garter=((y>1149)&(y<1164))|((y>1177)&(y<1185))|((y<1160)&(abs(abs(x)-86)<9))
            cloth|=garter|(y>=1188)
            for d in [-1,1]:bead(s,86*d,1155,107,5,6,2,SILVER)
        if look==5:cloth|=y>=1147
        if look==6:cloth|=y>=1208
    key,f=np.unique((f+len(v)*cloth[:,None]).ravel(),return_inverse=True)
    cloth=key>=len(v)
    v=np.rint(v[key%len(v)]).astype('i2')
    v[:,6:10]=np.array([2215,3390,2215,3390])*9;v[:,10:]=0
    x,y,z=v[cloth,:3].T/12
    if look==3:
        uv=paint(675+x,52+np.clip(edges(x,y,z),.006,.994)*332)
    else:
        uv=paint((VIOLET if look==6 else BLACK)*98+48+26*sin(x/22),463+y%120)
    v[cloth,6:8]=v[cloth,8:10]=np.rint(uv)
    k=np.where(cloth,7,0)
    def ring(u,t):
        a=TAU*(u-.5)
        h={3:945,4:860,5:902,6:921}[look]+(32 if look==3 else 20)*t
        if look==3:h+=29*(.5+.5*cos(a))**4
        return (np.interp(h,[860,900,950,1008],[120,132,150,164])+10)*sin(a),h,(np.interp(h,[860,900,950,1008],[112,115,124,133])+11)*cos(a)-9
    if look!=3:
        def skirt(u,t):
            a=TAU*(u-.5)
            if look==4:
                h=863+t*(274+12*sin(a)+6*sin(2*a))
                drape=3.5*sin(66*t+7*sin(a+.36))+1.9*sin(53*t-11*sin(a))
            elif look==5:
                h=905+t*(213+30*sin(a)**2+9*cos(a*11));drape=7*t*sin(14*a)
            else:
                h=927+t*(231+38*sin(a)+17*cos(8*a));drape=8*t*sin(14*a)+49*t*t
            rx=np.interp(h,[854,908,949,990,1040,1100,1260],[115,131,149,158,170,182,192])
            rz=np.interp(h,[854,908,949,990,1040,1100,1260],[110,114,124,134,139,145,148])
            return (rx+drape+5)*sin(a),h,(rz+drape+7)*cos(a)-12
        tex=lambda u,t:(535+236*(1-abs((2*u+.5)%2-1)),662+221*t)
        patch(s,skirt,152,58,1 if look==4 else 7,WINE if look==5 else VIOLET,tex if look==4 else None)
        def trim(u,t):
            x,h,z=skirt(u,.961+.04*t)
            return x*1.013,h,z*1.013
        patch(s,trim,152,3,2 if look==6 else 1,GOLD if look==6 else BLACK)
        if look==4:
            tube(s,lambda t:(55+13*sin(t*pi),920+155*t,124+5*t),2,SILVER,2)
            tube(s,lambda t:(53+12*cos(t*TAU),1078+12*sin(t*TAU),132+0*t),2.3,SILVER,2)
        elif look==5:
            def train(u,t):
                a=.54+(TAU-1.08)*u+.24*sin(2*pi*u)*t
                r=149+137*t+(6+18*t)*cos(a*16)
                return r*sin(a),926+t*(227+282*(1-cos(a))), (r-22)*cos(a)-31*t-10
            patch(s,train,166,37,7,WINE)
            def binding(u,t):
                x,h,z=train(u,.947+.055*t)
                return x*1.016,h,z*1.016
            patch(s,binding,166,4,1,BLACK)
            for d in [-1,1]:
                patch(s,lambda u,t:train(.021*u if d<0 else 1-.021*u,t),5,46,1,BLACK)
        else:
            def flounce(u,t):
                a=TAU*u;r=178+64*t+12*sin(a*14)
                return r*sin(a),942+147*t-24*sin(a)+10*sin(14*a)*t,(r-28)*cos(a)-12
            patch(s,flounce,185,24,7,NAVY)
            patch(s,lambda u,t:flounce(u,.961+.04*t),185,3,2,GOLD)
    patch(s,ring,120,9,1,BLACK)
    if look==3:
        def buckle(t):
            a=TAU*t
            return -23+25*np.sign(cos(a))*abs(cos(a))**.45,990+18*np.sign(sin(a))*abs(sin(a))**.45,131+2*cos(a)
        tube(s,buckle,3.4,GOLD,2,m=40)
        for j in range(4):bead(s,19+17*j,987-j*2,130-2*j*j,3,3,2,GOLD)
    return combine(v,f,k,s)

def shoes(group,S,look):
    v,f,k=group(13 if look==8 else 12)
    s=S()
    levels={3:[1270,1466,1496,1747,1776,1841],4:[1701,1720],5:[1513,1527,1805],6:[1540,1566,1659,1680,1710],8:[1624,1641]}[look]
    cuts=[lambda x,y,z,h=h:y-h for h in levels]
    if look==8:
        f=f.reshape(-1,3)
        f=f[(((f%5310)<1575)|((f%5310)>=1919)).all(1)].ravel()
    if look==4:cuts.extend([lambda x,y,z,d=d:abs(x)-d for d in (90,100)])
    if look==5:cuts.append(lambda x,y,z:y-1352-47*cos(x*.055))
    if look==6:cuts.append(lambda x,y,z:y-1302-60*cos(.05*x))
    v,tri=seams(v,f,*cuts)
    x,y,z=v[tri,:3].mean(1).T/12
    if look==8:
        mat=np.where(y<1624,SKIN,np.where(y<1641,IVORY,CORAL))
        for d in [-1,1]:
            for sign in [-1,1]:
                def ribbon(u,t):
                    a=sign*TAU*u*1.85
                    return d*(99+(62-11*u)*cos(a)),1457+171*u+9*t,(78-22*u)*sin(a)-11
                patch(s,ribbon,114,3,7,CORAL)
            for i in range(5):
                bead(s,d*(102+10*sin(TAU*i/5)),1615+10*cos(TAU*i/5),50,7,7,7,IVORY)
            bead(s,d*102,1615,54,6,6,2,GOLD)
    else:
        mat=np.full(len(tri),BLACK)
        if look==3:
            mat[:]=np.where(x>0,NAVY,RED)
            mat[(y<1270)|((y>1466)&(y<1496))|(y>1841)]=IVORY
            mat[(y>1747)&(y<1776)]=BLACK
        if look==4:
            mat[(abs(abs(x)-95)<5)&(z>5)]=NAVY
            mat[(y>1701)&(y<1720)]=SILVER
        if look==5:
            mat[(y<1352+47*cos(x*.055))|((y>1513)&(y<1527))|(y>1805)]=WINE
        if look==6:
            mat[:]=VIOLET
            mat[(y<1302+60*cos(.05*x))|(y>1710)]=BLACK
            mat[((y>1540)&(y<1566))|((y>1659)&(y<1680))]=GOLD
        for d in [-1,1]:
            if look==3:
                for j in range(10):
                    for side in [-1,1]:
                        def lace(t):
                            h=1439+27*(j+t)
                            return d*(97+side*18*(1-2*t)),h,np.interp(h,[1439,1490,1550,1650,1690,1743],[62,62,57,44,34,35])-2.6*(1-2*t)**2
                        tube(s,lace,2.5,IVORY,n=7,m=8)
            if look==5:
                for i in range(7):
                    bead(s,d*92,1262+i*17,107-i*2,5,6,2,GOLD)
            if look==6:
                for i in range(2):
                    bead(s,d*111,1551+i*118,60-i*21,15,19,2,GOLD)
                    bead(s,d*111,1551+i*118,67-i*21,11,14,9,VIOLET)
    # Index by triangle material to prevent bleeds across the stitches.
    dominant=mat
    keys,idx=np.unique((tri+len(v)*dominant[:,None]).ravel(),return_inverse=True)
    old=keys%len(v)
    mat=keys//len(v)
    v=np.rint(v[old]).astype("i2");x,y,z=v[:,:3].T/12;f=idx.ravel()
    k=np.where(mat==SKIN,0,1)
    uv=paint(mat*98+48+34*sin(x*.025),530+54*cos(y*.024))
    uv[mat==SKIN]=[2215*9,3390*9]
    v[:,6:8]=v[:,8:10]=np.rint(uv)
    v[:,10:]=0
    return combine(v,f,k,s)

def pigtails(S):
    s=S()
    def crown(u,t):
        a=(u-.5)*TAU
        b=(.968+.4*sin(a)**2+.98*(1-cos(a))*.5+.046*cos(a*8))*t
        r=1+.012*sin(48*a+6*t)
        return 86*r*sin(b)*sin(a),406-118*cos(b),6+115*r*sin(b)*cos(a)
    patch(s,crown,153,48,4,0,lambda u,t:(877+88*((u*14)%1),12+t*89))
    for d in [-1,1]:
        for i in range(26):
            phase=i*2.4;f=np.sqrt(i/26)
            def strand(t):
                a=phase+2.8*t
                r=f*(18+19*np.sin(t*np.pi))*(1-.64*t**4)
                h=t*(238+33*cos(phase))
                return d*(57+65*(1-np.exp(-t*13))+r*sin(a)+t*15*sin(t*16+.33*phase)+7*t*sin(t*18)),343-50*sin(t*TAU)*np.exp(-t*3)+h*t**.55,6-44*sin(t*4.4)+r*cos(a)+t*13*sin(t*12+phase)
            tube(s,strand,lambda t:(11 if i<18 else 7)*(1-t**5)**.69+.25,0,4,n=8,m=42,
                tex=lambda u,t:(872+91*u+(105 if d>0 else 0),12+425*t))
        bead(s,d*84,328,-8,29,24,1,NAVY if d>0 else RED)
        for j in range(5):
            def fringe(t):
                return d*(23+43*(1-np.exp(-6*t))+5*sin(12*t+j*.4)+j*3),314+244*t+8*j,74+9*sin(t*6+j*.6)-18*t
            tube(s,fringe,lambda t:6*(1-t**3)+.13,0,4,tex=lambda u,t:(871+89*u,13+87*t))
    return s.array()

def tails(S):
    s=S()
    for d in [-1,1]:
        path=CubicSpline(np.linspace(0,1,7),[[119,988,-89],[256,1031,-150],[359,1231,-110],[327,1424,-82],[218,1563,-71],[210,1738,-56],[289,1834,22]])
        def center(t):
            x,y,z=path(t).T
            return d*x,y,z
        tube(s,center,lambda t:20+16*sin(t*pi)+7*sin(12*t),VIOLET,7,17,96,lambda u,t:(6+246*u+(264 if d>0 else 0),658+233*t))
        def fin(u,t):
            a=TAU*u;r=6+75*sin(pi*t)**.85
            return d*(200+231*t+.42*r*cos(a)),1740+123*t-.83*r*cos(a),-60+181*t+r*sin(a)*.69
        patch(s,fin,7,11,3,SILVER,lambda u,t:(791+88*u,665+213*t))
    return s.array()
