"""Cut patterns for the three-dimensional inlays and leather harness.
Runs in figure.py's coordinate and skinning convention."""
def tile(k,u=.5,v=.5):
    return 1480+256*(k%4)+6+244*u,2090+256*(k//4)+6+244*v
def spot(k):
    return tuple(map(float,tile(k)))
def cord(x,y,z,r,material=2,n=7):
    v=np.broadcast_arrays(x,y,z,r)
    path=np.stack(v,axis=-1)
    tube(path,n,len(path)-1,lambda u,v,*args:tile(material,.5+.32*sin(2*pi*u),v),mat=2 if material in (2,6,11) else 1)
def platework():
    global group
    group=4
    # Convex lamellae overlap like shingles. The channel between them follows
    # the princess seam of the garment, even at the smallest setting.
    def at(a,y,h):
        x,z=body_surface(a,y,0)
        return x+h*sin(a),y,z+h*cos(a)
    for s in [-1,1]:
        for j in range(7):
            for k in range(9):
                a0=.13+.118*k+.058*(j%2)
                if a0>1.073:continue
                top,_=cut_pattern(np.array(a0),0)
                bottom=791-18*((a0-.52)/.54)**2
                h0=bottom-j*14.3
                if h0<top+20:continue
                u,v=grid(7,8)
                t=2*u-1
                a=s*(a0+.0605*t*(1-.045*v))
                y=h0+v*(22-8.8*abs(t)**1.39)-14+4*t*(a0-.6)
                if a0<.26:y+=6
                edge=mn(mn(u,1-u),mn(v,1-v))
                h=1.1+2.6*v+1.66*(1-t*t)+1.1*g(t,0,.18)*v-3.15*sm(edge,.119,0)
                x,y,z=at(a,y,h)
                mesh(x,y,z,tile([4,3,4,5,3][(j*3+k)%5],u,v),mat=1,reverse=s<0)
        a=s*np.linspace(.095,1.095,71)
        y=799-23*((abs(a)-.55)/.54)**2
        for dy,ht,r,k in [(0,2.3,3.4,1),(-1.6,4.9,1.28,2),(4,2.15,.9,6)]:
            cord(*at(a,y+dy,ht),r,k)
        # Real rolled straps and rivets on both sides of the cup.
        a=s*np.linspace(.015,1.25,85)
        y,_=cut_pattern(a,0)
        cord(*at(a,y+4.2,2.6),1.65,2)
        cord(*at(a,y+9.8,2.25),1.05,11)
        for i in range(7,82,10):
            q=at(a[i],y[i]+6.9,3.65)
            dome(*q,2.45,2.35,2.45,spot(11))
        # Vertical front gore and underbust piping.
        y=np.linspace(704,773,32)
        a=s*(.102+.33*sm(y,766,693))
        cord(*at(a,y,5.25),1.95,6)
        aa=s*np.linspace(.04,1.44,65);_,yy=cut_pattern(aa,0)
        cord(*at(aa,yy-3,2.1),1.42,2)
    # Bezel, garnet and granulated border clasp the overlapping centre pieces.
    for y,h,r in [(748,9,10),(776,9,6.2),(804,6,4)]:
        z=float(at(0.,np.array(float(y)),h)[2])
        dome(0,y,z,r,r*1.22,r*.52,spot(2),n=20,m=12)
        dome(0,y,z+2.7,r*.71,r*.94,r*.5,spot(15),n=16,m=12)
        for a in np.arange(10)*pi/5:
            dome(r*.89*sin(a),y+r*1.1*cos(a),z+2.6,1,1,1,spot(11),n=6,m=4)

def hipbelt():
    global group
    group=7
    def center(a):
        return 952+44*abs(cos(a))**4+15*cos(a)**7
    def loc(a,y,h):
        w,b,f=interpolate([[920,123,93,103],[940,129,107,107],[957,140,115,107],[981,146,123,103],[1007,152,129,94],[1044,158,134,84],[1072,146,134,80]],clip(y,920,1072))
        return (w+h)*sin(a),y,(f-b)*.5+((b+f)*.5+h)*cos(a)
    for j in range(4):
        u,v=grid(55,12);a=(j+u)*pi/2
        y=center(a)+v*34-9
        mesh(*loc(a,y,2.95+2*sin(v*pi)),tile(1,u,v),mat=1)
        A=np.linspace(j,j+1,69)*pi/2
        for dy in [-7,23]:
            cord(*loc(A,center(A)+dy,3.8),2,6)
            cord(*loc(A,center(A)+dy+np.sign(5-dy)*3,4.83),.7,11,n=5)
    for a in np.linspace(-pi,pi,42,endpoint=False):
        x,y,z=loc(a,center(a)+8,5)
        dome(x,y,z,3.75,3.75,3.75,spot(2))
    for s in (-1,1):
        for j in range(2):
            a=s*(.553 if not j else pi-.553)
            u,v=grid(9,12)
            aa=a+.086*(u-.5)
            yy=center(aa)+v*45-15
            xx,_,zz=loc(aa,yy,6.75+1.2*sin(u*pi))
            mesh(xx,yy,zz+(1-j)*12*v*v,tile(8,u,v),mat=1)
            x,y,z=loc(a,center(a)+29,7.5)
            z+=12*(1-j)
            t=np.linspace(0,2*pi,24)
            cord(x+8.3*sin(t)*cos(a),y+9*cos(t),z-8.3*sin(t)*sin(a),1.9,2)
    x,y,z=loc(0.,center(0.)+8,6)
    dome(x,y,z,15,18,5,spot(6),n=24,m=16)
    dome(x,y,z+3,10,13,5,spot(2),n=20,m=12)
    dome(x,y,z+6,6,9,5,spot(15),n=16,m=12)

def gaiter(s,legdata):
    global group
    group=7
    def at(a,y,h):
        l,r,f,b,_,_=interpolate(legdata,y)
        p=(l+r)*.5
        cz=(f+b)*.5-780
        x,z=register_limb(s*(p+sin(a)*(r-l)*.5),y,cz+cos(a)*(b-f)*.5,p,cz,s,False)
        return x+s*h*sin(a),y,z+h*cos(a)
    def axis(a):return 1186+5*cos(a)-3*sin(a)
    for j in range(4):
        u,v=grid(30,8)
        a=(j+u)*pi/2;y=axis(a)+20*(v-.5)
        mesh(*at(a,y,5.65+1.26*sin(v*pi)),tile(8,u,v),mat=1,reverse=s<0)
        A=np.linspace(j,j+1,35)*pi/2
        for dy in [-8.8,8.8]:
            cord(*at(A,axis(A)+dy,6.25),1.25,1)
    for a in np.linspace(0,2*pi,23,endpoint=False):
        if .23<a<.74:continue
        dome(*at(a,axis(a),7.24),2.56,2.4,2.56,spot(2))
    t=np.linspace(0,2*pi,35)
    a=.48+.181*np.sign(sin(t))*abs(sin(t))**.4
    y=axis(a)+13.7*np.sign(cos(t))*abs(cos(t))**.4
    cord(*at(a,y,8.7),2.35,2)
    a=np.linspace(.45,.679,9)
    cord(*at(a,axis(a),8.9),1.36,11)
