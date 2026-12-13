"""Parametric sculpture. Dimensions and the three texture projections are calibrated to atelier.jpg."""
import numpy as np, struct
from fit import front_shape
from human import register_limb,register_body
from scipy.interpolate import PchipInterpolator as P, CubicSpline as C
from numpy import sin,cos,pi,exp,sqrt,abs,clip,maximum as mx,minimum as mn,where as sel
from pathlib import Path
root=Path(__file__).resolve().parent/'viewer'
def sm(x,a,b):
    q=clip((x-a)/(b-a),0,1)
    return q*q*(3-2*q)
def g(x,u,s):
    return exp(-((x-u)/s)**2)
def grid(n,m):
    return np.meshgrid(np.linspace(0,1,n+1),np.linspace(0,1,m+1))
def interpolate(rows,k,kind=P):
    arr=np.array(rows,float)
    return [kind(arr[:,0],a)(k) for a in arr.T[1:]]
def normalize(a):
    return a/mx(1e-9,np.linalg.norm(a,axis=-1,keepdims=True))
def vec(*args):return np.stack(np.broadcast_arrays(*args),-1)
parts=[];groups=[];group=0
# Indices follow construction, so an overlapping shoulder can be weighted
# independently of the fitted bodice even when both share the same mesh.
bindings={}
def bind_parts(first,name):
    for idx in range(first,len(parts)):bindings.setdefault(idx,name)
digits=['Pinky','Ring','Middle','Index','Thumb']
def mesh(x,y,z,uv,uv2=None,blend=0,mat=0,wing=0,reverse=False,wrap=False):
    p=vec(x,y,z)
    i=np.arange(x.size).reshape(x.shape)
    a,b,c,d=[j.ravel() for j in (i[:-1,:-1],i[:-1,1:],i[1:,:-1],i[1:,1:])]
    tri=vec(a,b,c,b,d,c).reshape(-1,3)
    n=normalize(np.cross(np.gradient(p,axis=1),np.gradient(p,axis=0)))
    if wrap:
        n[:,0]=n[:,-1]=normalize(n[:,0]+n[:,-1])
    if reverse:
        n=-n
        tri=tri[:,::-1]
    if uv2 is None: uv2=uv
    attrs=vec(*uv,*uv2,blend,mat,wing)
    assert np.isfinite(attrs).all() and np.isfinite(p).all()
    groups.append(group)
    parts.append((np.concatenate((p,n,attrs),axis=2).reshape(-1,13),tri))
def split_last(cut,upper,lower):
    # Duplicate the joining edge for two independently selectable mesh objects.
    p,f=parts.pop();groups.pop()
    for sides,key in [(p[f,1].mean(1)<cut,upper),(p[f,1].mean(1)>=cut,lower)]:
        take=f[sides]
        assert len(take)
        ids,refs=np.unique(take.reshape(-1),return_inverse=True)
        parts.append((p[ids],refs.reshape(-1,3)));groups.append(key)
def ring(y,x,z,center=0):
    # Align the seam with the same cross-section in each set.
    h=920 if not center else 1224
    a=np.linspace(0,2*pi,y.shape[1])[None,:]
    bind=sm(abs(y-h),22,4)
    idx=np.argmin(abs(y[:,0]-h))
    y[idx,:]=h
    if center:
        rad=69.2;deep=85
        x0=center*(88+rad*sin(a));z0=7+deep*cos(a)
    else:
        x0=123*sin(a);z0=5+98*cos(a)
    x+=(x0-x)*bind
    z+=(z0-z)*bind
def tube(coords,n,m,texture,mat=1,wing=0,ripple=0,aspect=1):
    u,v=grid(n,m)
    path=np.array(coords)
    t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(path[:,:3],axis=0),axis=1))]
    vals=C(t/t[-1],path,bc_type='natural')(v[:,0])
    p=vals[:,:3]
    r=vals[:,3,None]
    tangent=normalize(np.gradient(p,axis=0))
    b=normalize(np.cross(tangent,[1,0,0] if np.max(abs(tangent[:,0]))<.96 else [0,0,1]))
    h=normalize(np.cross(tangent,b))
    a=2*pi*u
    if ripple:r=r*(1+.031*sin(v*ripple*2*pi+.55*sin(a*3+v*17))+.012*sin(4*pi*v*ripple))
    q=p[:,None,:]+r[:,:,None]*(cos(a)[:,:,None]*b[:,None,:]+aspect*sin(a)[:,:,None]*h[:,None,:])
    x,y,z=np.moveaxis(q,2,0)
    uv=texture(u,v,x,y,z,vals)
    mesh(x,y,z,uv,mat=mat,wing=wing,wrap=True)
def tubeColor(path,typ='gold',wing=0,n=8,m=None):
    spots={'gold':(232,1015),'metal':(224,1376),'black':(276,553),'hair':(219,480),'horn':(399,293),'nail':(110,1198)}
    cx,cy=spots[typ]
    tube(path,n,m or 3*len(path),lambda u,v,x,y,z,V:(cx+2.2*sin(2*pi*u),cy+2.2*cos(2*pi*u)+v),mat=2 if typ in ['gold','metal'] else 1,wing=wing)
def dome(cx,cy,cz,rx,ry,rz,spot,mat=2,n=10,m=6):
    u,v=grid(n,m); a=2*pi*u; b=pi*(v-.5)*.999
    x=sin(a)*cos(b);y=sin(b);z=cos(a)*cos(b)
    mesh(cx+rx*x,cy+ry*y,cz+rz*z,(spot[0]+x*2.5,spot[1]+y*2.5),mat=mat,wrap=True)
# Face: contoured eye sockets, cheekbones, brow, nasal bridge, lips and jaw
def portraitUV(x,y):
    return 633.5+x*4.68,2048+clip(540+4.68*(y-421),2,1250)
def face():
    global group,faceDepth
    from head import sculpture
    from scipy.interpolate import RegularGridInterpolator
    from scipy.ndimage import gaussian_filter,maximum_filter
    # Registered lateral and portrait materials on anatomical head and eye meshes.
    points=[]
    for i,(p,f,ns) in enumerate(sculpture()):
        x,y,z=p.T
        points.append(p)
        py=P([300,312,338,349,368,400,421,438,461,465,471,482,491,500,512,525,531.5,540],
             [95,117,184,209,249,306,350,382,420,431,447,467,482,502,525,549,562,593])(y)
        rim=P([95,115,170,199,220,244,275,305,321,330,342,354,362,380,400,417,425,430,436,441,445,450,457,465,469,473,477,482,485,492,497,501,505,510,516,529,539,548,554,559,563,593],
              [550,571,667,698,712,725,730,734,736,734,728,728,731,740,752,763,765,764,761,754,742,732,730,731,732,731,729,724,723,726,725,723,718,713,709,710,710,707,703,697,685,570])(py)
        sx=mn(500+z*2.045,rim-3)
        sx-=9*g(x,0,17)*g(y,422,16)
        prof=sm(y,327,353)*sm(z,0,26)
        U,V=portraitUV(x,y)
        U=633.5+(U-633.5)*(.994+.035*g(y,494,30))
        # Keep hair out of the side of the jaw and keep the chin inside the profile silhouette.
        cap=P([295,398,424,443,455,480,495,510,521,532,548],[64,65,66,59,57.5,52,46.7,37,23,12,10])(y)
        signed=np.sign(x)
        u=abs(U-633.5)/4.68
        d=mx(u-(cap-5),0)
        U=633.5+signed*(mn(u,cap-5)+4.4*np.sin(d/5))*4.68
        U+=signed*sm(65-z,0,22)*17*sm(y,466,401)
        U+=2.7*sin(y*.5+x*.32)*sm(d,1,11)
        V-=1.24*d*sm(y,466,506)
        V=mn(V,2048+1045+9*sm(abs(x),25,0))
        sx=mx(sx,585+31*sm(y,459,424)-10*sm(y,441,471))
        # Points behind the cheek use the lateral material at all angles.
        fixed=sm(z,88,54)*sm(y,428,452)
        prof=sel(fixed>.0,1-fixed,prof)
        face_mat=sel(fixed>.0,7,4)
        chin=P([565,600,616,655,688,703,739,790],[510,537,549,552,557,545,506,470])(clip(sx,565,790))
        py=mn(py,chin-2)
        py=mn(py,430+95*sm(sx,772,711)+57*sm(sx,734,716))
        sx=mn(sx,755+6*g(py,428,9))
        # Keep just one iris and brow map across a turn. The profile provides
        # the temples, far cheek, nasal silhouette and the underside of the jaw.
        orbit=sm(y,376,392)*sm(y,449,433)*sm(abs(x),62,50)*sm(z,60,79)
        lip=sm(y,466,478)*sm(y,515,501)*sm(abs(x),43,31)*sm(z,69,91)
        prof*=1-mx(orbit,.79*lip)*(face_mat==4)
        attrs=vec(U,V,1536+sx,py,prof,face_mat,0)
        groups.append(group)
        parts.append((np.column_stack((p,ns,attrs)),f))
    # Rasterise the frontal envelope to fit the lashes, jewellery and removable half mask.
    p=np.concatenate(points)
    from scipy.interpolate import griddata
    Q=np.zeros((253,165))
    X=np.clip(np.rint(p[:,0]+82).astype(int),0,164)
    Y=np.clip(np.rint(p[:,1]-300).astype(int),0,252)
    np.maximum.at(Q,(Y,X),p[:,2])
    high=maximum_filter(Q,5)
    high[Q>high-7]=Q[Q>high-7]
    mask=high>0
    iy,ix=np.where(mask)
    zgrid=griddata(np.column_stack((iy,ix)),high[mask],np.indices(Q.shape).transpose(1,2,0),fill_value=0)
    field=RegularGridInterpolator((np.arange(300,553),np.arange(-82,83)),gaussian_filter(zgrid,1.1),bounds_error=False,fill_value=10)
    faceDepth=lambda xx,yy:field((yy,xx))
    for s in [-1,1]:
        for off in np.linspace(-11,16.4,24):
            bx=s*(32+off);by=414.72+.021*off**2-.102*off+.12*sin(off*3)
            bz=float(faceDepth(bx,by))-.06
            size=(off+12)/28+.11*sin(off*4.7)
            tube([[bx,by+.2,bz,.32],[bx+s*(.2+size*.94),by-.2,bz+1.6,.24],[bx+s*(1+2.25*size),by-.86-1.68*size,bz+2.4+2.38*size,.064]],5,4,lambda u,v,x,y,z,V:(281+u,331),0)
        # Two small reflections follow the eyeball surface.
        for dx,dy,r in [(-1.92,-1.86,.72),(1.85,1.0,.31)]:
            ax=s*31.15+dx;ay=419.7+dy
            az=float(faceDepth(ax,ay))
            dome(ax,ay,az+.39,r,r*.91,r*.62,(312,692),mat=2)
    dome(14.3,458.5,float(faceDepth(14.3,458.5))+.38,.82,.82,.84,(701,2763),mat=2)
    group=4
    # Choker is a separate narrow rolled band over the neck.
    u,v=grid(72,10);a=u*2*pi
    w=46.2+.9*sin(pi*v);d=57.7+1.1*sin(pi*v)
    mesh(w*sin(a),547+14*v+4*cos(a),4+d*cos(a),(628+154*sin(a),2048+1158+46*v),mat=1,wrap=True)
    group=14
    startHair=len(parts)
    # continuous rear hair, with independently flowing locks below the jaw
    u,v=grid(100,94); a=(2*u-1)*pi
    yy=287+351*v
    width,depth,zc,edge=interpolate([
    [287,.6,2,4,0],[297,43,55,4,0],[312,69,88,0,0],[333,83,105,-1,0],
    [345,90,111,-2,.14],[354,93,113,-2,.43],[372,99,116,-5,.57],[409,107,116,-9,.605],
    [436,112,118,-10,.59],[468,111,111,-10,.56],[508,117,105,-10,.48],[552,124,98,-12,.48],
    [591,112,92,-12,.54],[638,84,88,-18,.73]],yy)
    w=sm(yy,330,510)
    a=(2*u-1)*(pi-edge)+pi
    wave=(sin(10*a+yy*.056)*3+sin(21*a-yy*.033)*2+sin(43*a+yy*.015)*1.65)*w
    x=(width+wave)*sin(a);z=zc+(depth+wave)*cos(a)-10*sm(yy,380,540)*sm(cos(a),.4,.78)
    y=yy-sm(yy,570,638)*(9+12*sin(17*a)+11*cos(35*a)+24*abs(sin(a))**3)
    # High-resolution hairline and side locks
    fu,fv=portraitUV(x,y)
    bright=sm(yy,300,328)*sm(yy,554,470)*sm(cos(a),.61,.82)
    extent=116+286*sm(yy,308,368)+53*sm(yy,368,435)
    fu=633+((fu-633)/mx(1,width*4.68))*mn(extent,width*4.68)
    bu=1245+71*sin(a*1.77)+5*sin(a*4.66+yy*.034)
    backCap=12+64*sm(yy,285,384)
    bu=clip(bu,1245-backCap,1245+backCap)
    mesh(x,y,z,(clip(fu,124,1124),fv),(bu,clip(339+(yy-287)*.65,321,564)),1-bright,mat=3,wrap=False)
    for s in [-1,1]:
        group=14
        # side sections framing cheeks
        for j in range(7):
            path=[]
            for k,(h,off,dep,r) in enumerate([(313,36,61,6),(338,56,77,12),(378,68,76,15),(428,79,65,16),(465,75,63,15),(516,80,58,18),(551,76,62,18),(586,82,68,13),(615,69,75,6),(634,58,81,.2)]):
                off+=j*5*sm(h,309,376)+sin(k*1.75+j*1.31)*min(10,k*1.2)
                path.append([s*off,h-j*1.5+4*sin(j*7+k),dep-j*13-5-12*sm(h,368,306),r*(.80 if j<4 else .72)])
            def locks(u,v,x,y,z,V):
                return (633+s*(371+9*j+15*sin(y*.039+1.4*j)+27*sin(u*2*pi)),2048+clip(337+2.89*(y-337),330,1173))
            path[0][0]*=.6
            path[0][2]=29-j*5
            path[0][3]=.08
            path[1][0]*=.82
            path[1][2]-=19
            path[1][3]*=.66
            tube(path,12,55,locks,3)
        for j in range(4):
            def fine(u,v,x,y,z,V):
                p=sm(y,329,379)
                return (633+s*(160+142*p+12*j+19*sin(2*pi*u)+44*sm(y,374,449)+11*sin(.05*y)),2048+clip(74+3.66*(y-336),58,1190))
            tube([[s*(34+2*j),337,67,.38],[s*(55+3*j),367,89-j*3,3],[s*(64+3*j),410,83-j*4,4.4],[s*(70+4*j),453,82-j*5,4.5],[s*(61+4*j),497,79-j*4,4.7],[s*(73+6*j),543,73-j*9,6],[s*(63+8*j),577,78,4],[s*(79+3*j),622-5*j,82,.15]],10,51,fine,3)
        for j in range(7):
            f=j/6
            tube([[s*(81-22*f),410,-36-21*f,.2],[s*(111-61*f),462,-59-42*f,16],[s*(106-73*f),514,-55-55*f,18],[s*(93-66*f),568,-52-58*f,15],[s*(98-76*f),604,-47-58*f,11],[s*(77-63*f),633+12*sin(j*2),-39-54*f,.2]],11,33,lambda u,v,x,y,z,V:(1245+s*(j-3)*16+11*sin(u*2*pi),clip(y,391,550)),1)
        # The horns are handled separately from the hair below.
        for p,_ in parts[startHair:]:
            x,y,z=p[:,0],p[:,1],p[:,2]
            # Sweep the hair away from the cheekbone and jaw, tucking it back under the horn.
            sweep=P([260,334,376,405,420,436,453,467,500,530,550,571,610,659],
                    [0,0,5,12,17,28,40,49,50,45,38,28,13,2])(y)
            z-=(sweep-13*sm(y,440,499)*sm(y,575,510))*sm(z,-48,66)
            x-=np.sign(x)*7*sm(y,417,470)*sm(y,590,508)*sm(z,-10,34)
            z+=sm(y,416,455)*sm(y,556,513)*sm(z,-15,30)*18
            # Let the ends drape over the collarbones rather than through them.
            z+=20*sm(y,509,594)*sm(z,7,54)*sm(abs(x),122,79)
        startHair=len(parts)+1
        group=1
        # the coiled horn with fluted growth ridges
        path=[[s*x,y,z,r] for x,y,z,r in [(66,345,28,38),(98,318,21,41),(124,302,-10,38),(144,300,-54,34),(154,320,-90,30),(155,357,-105,26),(150,401,-94,22),(143,435,-62,19),(140,445,-25,16.5),(145,435,6,14),(160,410,17,11),(181,390,14,6),(201,377,4,.45)]]
        def ht(u,v,x,y,z,V):
            # unwrap the ribbed keratin from the side elevation
            sy,sx,r=interpolate([[0,181,538,29],[.098,142,539,67],[.20,99,484,69],[.32,81,399,54],[.44,122,338,51],[.55,189,313,47],[.66,284,323,41],[.75,351,380,34],[.83,384,461,24],[.91,354,523,21],[.96,290,534,14],[1,231,512,2]],v,C)
            dx=np.gradient(sx,axis=0);dy=np.gradient(sy,axis=0);k=r*cos(2*pi*u)/mx(1e-5,np.hypot(dx,dy))
            return 1536+sx-dy*k,sy+dx*k
        tube(path,28,176,ht,1,ripple=39)

face()
from hair import locks
group=14
locks(mesh)
group=4
exec((Path(__file__).resolve().parent/'anatomy.py').read_text())
exec((Path(__file__).resolve().parent/'atelier.py').read_text())
core()
bodice(0)
platework()
hipbelt()
def torso():
    # Lower waist panel and belt meet the shared torso at the waist ring.
    global group
    group=7
    u,v=grid(152,78);a=2*pi*u
    y=920+218*v
    w,back,front,fw,bw=interpolate([
    [920,123,-93,103,120,117],[940,129,-107,107,127,124],[957,140,-115,107,136,135],
    [981,146,-123,103,142,139],[1007,152,-129,94,145,140],[1044,158,-134,84,151,148],
    [1072,146,-134,80,146,142],[1096,90,-121,74,84,95],[1120,46,-100,57,42,48],
    [1134,16,-61,35,16,15],[1138,2,-20,9,2,2]],y)
    x=w*sin(a);q=abs(x);t=cos(a)
    z=(back+front)/2+(front-back)/2*t
    z+=sm(t,0,.34)*(3*g(q,49,34)*g(y,880,70)-5*g(x,-4,6)*g(y,928,6))
    z+=sm(-t,0,.6)*(6*g(q,0,14)*g(y,900,100)-12*g(q,71,39)*g(y,1068,53)+19*g(q,0,8)*g(y,1089,46))
    ring(y,x,z)
    # Project the belt separately from the sides of the hip.
    ax=sel(t>0,289.7+sin(a)*fw,1244-sin(a)*bw*.964)
    hide=sm(abs(x),74,104)*sm(y,1004,1052)
    hide=mx(hide,sm(abs(x),63,120)*sm(y,960,920))
    # Match the shared waist ring and feather the projection into the belt.
    join=sm(y,948,920)
    ax+=join*(sel(t>0,289+96*np.tanh(x/106),1245-48*np.tanh(x/73))-ax)
    hide+=join*(sm(abs(t),.84,.36)-hide)
    mesh(x,y,z,(ax,mn(y,1131)),tile(0,u,v),hide,mat=0,wrap=True)
    group=4
    # Central overlapping scales on the breastplate.
    for yy,num in [(735,1),(757,2),(779,3),(802,2),(821,1)]:
        for j in range(num):
            uu,vv=grid(10,10)
            xx=23*(j-(num-1)/2)+11*(uu-vv)
            hh=yy+16*(uu+vv-1)
            w=body_curves[0](hh)
            depth=body_surface(np.arcsin(xx/(w+4.6)),hh,0)[1]+1.2+4*(1-abs(uu-vv))+1.25*(uu+vv)
            depth-=sm(hh,805,837)*8
            # Bevel each tapering lower edge back into the underlying panel.
            for edge in [(slice(None),-1),(-1,slice(None))]:
                U,V=grid(10,3)
                X=xx[edge];Y=hh[edge];Z=depth[edge]-8*V
                mesh(X+0*V,Y-.8*V,Z,(289+X,Y-2*V),mat=2)
            mesh(xx,hh,depth,(289+xx,hh),mat=2)

torso()
# Profile surfaces registered independently to front, side and rear
def limb(s,rows,N=68,M=42,typ=0,offset=0,flags='',exponent=1):
    u,v=grid(M,N)
    a=2*pi*u;si=sin(a);co=cos(a)
    y=rows[0][0]+(rows[-1][0]-rows[0][0])*v
    inner,outer,l,r,bi,bo=interpolate(rows,y)
    deform=0
    if 'cuff' in flags:
        deform=-si*(21*sm(y,985,900)+10*sm(y,1011,1087))
    if 'pad' in flags:
        deform+=(-10*cos(4*a)+6*si)*g(y,630,176)+8*si*sm(y,722,790)
    if 'shin' in flags:
        deform-=28*(1-abs(si))*sm(y,1375,1250)
    p=(inner+outer)/2; rad=(outer-inner)/2
    x=s*(p+rad*si)
    z=(l+r)*.5-780+offset+(r-l)*.5*np.sign(co)*abs(co)**exponent
    yy=y+deform
    # project the corresponding visible surfaces
    fx=289+x; fy=yy
    bx=1245-s*((bi+bo)*.5+si*(bo-bi)*.5);by=yy
    sx=(l+r)/2+(r-l)*co*.479; sy=yy
    if 'leg' in flags:
        fx=289+x-s*si*3
        fy=yy+sel(s<0,2,-2)*g(y,1187,105)
        by=yy+11*g(y,1195,90)
        # The side drawing has a gauntlet in front of this thigh.
        sx=clip(sx,720,844)
        sy+=10*g(yy,1194,50)
        by=mn(by,1495)
    if 'boot' in flags:
        by=clip(yy+sel(s>0,3,-1),1508,1870)
        fy=mn(yy,1870)
        sy=clip(yy,1505,1870)
        sx=mx(l+6,mn(r-7,sx))
        sx=sel(y>1856,862+sin(a)*14,sx)
        sy=mn(sy,1862)
        by=mn(by,1856);fy=mn(fy,1866)
        fx=289+s*(p+si*(rad-4));bx=1245-s*(p+si*(rad-7))
    if 'shin' in flags:
        by=clip(yy,1238,1490);sx=mn(sx,868)
        sy=mx(yy,1249+18*(1-co))
    if 'belt' in flags:
        sx=clip(sx,728,785)
        sy=sel(y<1350,1314,1409)+sin(a)*3
        by=sel(y<1350,1314,1414)+sin(a)*4
        fy=by
        fx=sel(y<1350,175,190)+5*si
    if 'arm' in flags:
        narrow=sm(yy,786,742)
        x=x*(1-narrow)+(153+31*si)*s*narrow
        z=z*(1-narrow)+(-40+37*co)*narrow
        fx=289+s*(p+si*(rad-2));bx=1245-s*((bi+bo)*.5+si*((bo-bi)*.5-3))
        sy=clip(yy,788,891); sx=clip(sx,l+8,r-9)
    if 'cuff' in flags:
        fx=289+s*(p+si*(rad-3));bx=1245-s*((bi+bo)*.5+si*((bo-bi)*.5-4))
        sy=clip(y,928,1080); sx=clip(sx,744,829)
        fy=mx(fy,936-(p+si*rad-165)*.47)
    if 'pad' in flags:
        fy=mx(yy,575);sy=clip(yy,558,756);by=clip(yy,574,744)
        sx=clip(sx,689,795)
    if 'glove' in flags:
        fx=289+s*(p+si*(rad-3));fy=mn(yy,1160);by=mn(yy,1164)
        bx=1245-s*((bi+bo)*.5+si*((bo-bi)*.5-5));sx=clip(sx,778,833)
    k=sm(abs(si),.59,.96)
    if 'shin' in flags or 'pad' in flags:k=sm(abs(si),.42,.87)
    if 'leg' in flags:
        k=sm(abs(si),.75,.97)
        sx=sel(y<1230,289+s*(p+si*(rad-12)),sx)
        sx=sel((y>=1213)&(y<1285),203+si*15,sx)
        sy=sel(y<1272,yy,sy)
        bx=1245-s*((bi+bo)*.5+si*((bo-bi)*.5-4))
    if 'boot' in flags:k=sm(abs(si),.44,.85)
    if 'pad' in flags:
        k=mx(k,sm(-co,-.36,.32));sx=clip(sx,693,787)
        fx=289+s*clip(abs(x),132+sm(yy,606,700)*34,186)
        sy=clip(y+14*(1-abs(co))-7,558,760)
        by=clip(yy,570,710)
    if 'arm' in flags:
        x,z=register_limb(x,yy,z,p,(l+r)*.5-780,s,True)
        # Skin with a continuous material across the elbow.
        skin=tile(0,u,v)
        mesh(x,yy,z,skin,tile(12,u,v),.22+.17*g(yy,863,19)+.36*sm(yy,809,755),mat=0,reverse=s<0,wrap=True)
        return
    if flags=="leg":
        x,z=register_limb(x,yy,z,p,(l+r)*.5-780,s,False)
        ring(yy,x,z,s)
        # Cross-fade to an unbroken skin chart away from the hip.
        blend=mx(sm(yy,1104,1152),sm(abs(x),59,94)*sm(yy,1020,1050))
        px=sel(co>0,fx,bx);py=mn(yy,1154)
        mesh(x,yy,z,(px,py),tile(0,u,v),blend,mat=0,reverse=s<0,wrap=True)
        return
    # Side-view registration for inner surfaces that are hidden in the turnaround
    mesh(x,yy,z,(sel(co>0,fx,bx),sel(co>0,fy,by)),(sx,sy),k,mat=typ,reverse=s<0,wrap=True)
def shoulder(s):
    # Lateral registration of each separate forged lamella. The three upper
    # plates rise over the shoulder, the lower three wrap down the arm.
    levels=[
        (406,139,160,135,170,[785,700,654,632,604,620,637,675,765],[815,747,691,666,637,659,672,715,780]),
        (406,147,165,154,195,[790,710,674,653,621,647,658,691,759],[794,737,721,706,706,697,708,731,768]),
        (410,143,159,170,224,[753,721,699,683,663,676,673,693,746],[830,796,798,789,810,791,791,792,812]),
        (414,127,136,189,211,[760,747,742,741,744,741,739,743,759],[895,887,890,902,931,899,885,884,886]),
        (416,117,121,189,206,[876,857,860,871,891,864,855,856,867],[980,981,988,1005,1033,1004,986,979,979]),
        (419,109,108,185,202,[959,947,948,954,982,953,942,945,953],[1074,1076,1084,1098,1116,1095,1082,1074,1070])]
    for j,(c,left,right,inner,outer,upper,lower) in enumerate(levels):
        u,v=grid(56,26)
        b=2*u-1
        q=sin(1.365*b)/sin(1.365)
        # Let material flow a little farther around the corners than a planar projection.
        coord=.66*q+.34*b
        sourceX=c+coord*sel(q<0,left,right)
        top=P(np.linspace(-1,1,9),upper)(coord)
        bot=P(np.linspace(-1,1,9),lower)(coord)
        if j<3:
            widen=1-(1-v)*[.41,.30,.14][j]
            sourceX=c+(sourceX-c)*widen
            if j==0:
                top=P(np.linspace(-1,1,9),upper)(coord*widen)
        else:
            widen=1-.04*(1-v)
        if j==1:
            top=P(np.linspace(-1,1,9),upper)(coord*widen)+6
            bot=mx(bot,top+14)
            bot+=18*abs(coord)**4
        sourceY=top+(bot-top)*v
        # Ridges, return at the rim and a deep undercut between layers.
        z=-40+q*sel(q<0,left,right)*widen/2.23
        y=546+(sourceY-604)/2.25
        radius=inner+(outer-inner)*(v**.75)+5*g(q,0,.089)-4*sm(v,.93,1)
        x=s*(radius-(radius-148)*(1-cos(b*1.38))/.81-2*abs(q)**5)
        if j<3:
            x+=s*(5.5*abs(q)**4-6*(1-v)**2)
        if j>=3:
            x+=s*2.5*g(v,.83,.1)*g(q,0,.1)
        # Inset the texture samples from the silhouette, keeping the edge trim intact.
        sx=sourceX*.977+.023*c
        sy=sourceY+2-4.8*v
        # The upper plate tapers to a ridge, clear the hair above it
        if j<3:
            minY=P([255,267,292,331,368,406,455,500,535,568,590],
                   [790,763,702,656,630,609,630,648,691,754,790])(clip(sx,255,590))
            sy=mx(sy,minY+3)
            sy=mn(sy,799+5*abs(coord))
        # Rolled edge and peened fasteners follow each plate.
        cord(x[-2]+1.01*s,y[-2]+.14,z[-2],1.35,6)
        cord(x[-5]+1.18*s,y[-5],z[-5],.67,11,n=5)
        for ii in (6,28,50):
            dome(x[-6,ii]+s*1.8,y[-6,ii],z[-6,ii],2.36,2.36,2.36,spot(2))
        # Metallic undersides are rolled inward, so no open edges show through.
        mesh(x,y,z,(1536+sx,sy),mat=1,reverse=s>0)
        u,v=grid(56,5)
        X=x[-1,:];Y=y[-1,:];Z=z[-1,:]
        dx=143*s-X
        mesh(X+.28*v*dx,Y+v*2.4,Z+v*(-40-Z)*.28,(1536+sx[-1,:],sy[-1,:]-5*v),mat=1,reverse=s>0)
        for edge in [0,-1]:
            u,v=grid(4,26)
            x1=x[:,edge,None];y1=y[:,edge,None];z1=z[:,edge,None]
            mesh(x1+u*(150*s-x1),y1+u*1.3,z1+u*(-40-z1)*.22,
                 (1536+sx[:,edge,None]+(1 if edge==0 else -1)*u*4, sy[:,edge,None]),mat=1)
    # Dark lining inside the overlapping shoulder shells
    u,v=grid(40,26)
    a=(u-.5)*pi*1.15
    y=581+166*v
    x=s*(149+(27+5*sin(v*pi))*cos(a))
    z=-40+(49-9*v)*sin(a)
    mesh(x,y,z,(1536+386+36*sin(a),833+28*sin(2*pi*v)),mat=0,reverse=s>0)

exec((Path(__file__).resolve().parent/'hands.py').read_text())
for s in [-1,1]:
    group=4
    startArm=len(parts)
    limb(s,[
    [593,129,171,725,760,127,168],[625,112,189,685,792,111,190],[671,112,196,683,793,113,190],[724,121,199,688,789,118,195],
    [757,127,198,693,784,125,196],[796,130,198,697,777,128,195],[849,133,209,704,768,131,206],
    [872,137,212,705,777,137,207],[902,144,216,712,786,143,215],[940,153,219,721,793,151,214],
    [988,170,222,742,809,169,219],[1075,181,224,769,820,181,225]],N=65,M=36,flags='arm')
    startGuard=len(parts)
    shoulder(s)
    bind_parts(startGuard,"guard")
    limb(s,[[915,164,219,746,778,160,216],[920,156,223,720,804,151,221],[929,153,222,715,809,152,220],[965,161,231,725,813,162,227],[1016,171,233,741,829,170,233],[1068,174,233,758,838,175,231],[1082,172,236,761,845,174,235],[1087,180,226,766,832,179,224]],N=43,M=34,typ=1,flags='cuff')
    for i,(X,Y) in enumerate([(223,937),(231,976),(233,1014),(233,1054)]):
        tube([[s*(X-4),Y,0,8],[s*(X+8),Y-1,1,6],[s*(X+18),Y-8,2,.3]],10,9,lambda u,v,x,y,z,V:(489+6*sin(u*2*pi),y+3),1)
    hand(s,0)
    bind_parts(startArm,"arm")
    # legs, thigh belts, boots
    legdata=[[994,54,133,705,860,51,131],[1033,12,152,683,874,9,154],[1069,1,161,666,874,0,161],[1093,0,166,664,874,0,166],[1125,1,166,669,875,0,167],[1150,5,164,680,878,4,166],[1173,12,159,696,877,10,163],[1181,12,160,700,879,10,161],[1184,9,161,700,881,9,161],[1203,11,158,702,882,11,160],[1208,15,156,708,879,16,158],[1248,21,151,709,875,21,154],[1298,26,146,710,871,25,144],[1318,28,142,711,865,30,139],[1350,33,139,712,859,33,136],[1394,37,140,711,848,37,138],[1433,40,139,702,836,40,139],[1483,41,143,692,827,41,144],[1513,45,145,692,826,45,144]]
    limb(s,legdata,N=118,M=58,flags='leg')
    split_last(1224,7,10)
    gaiter(s,legdata)
    group=10
    limb(s,[[1480,43,149,686,838,43,149],[1491,37,156,677,838,37,156],[1525,38,156,680,833,38,156],[1560,40,155,682,816,40,155],[1610,46,150,688,810,46,150],[1680,54,142,694,803,54,142],[1721,57,141,693,803,57,141],[1742,56,141,690,806,56,141],[1780,53,145,686,827,53,145],[1805,53,150,684,851,53,149],[1819,51,157,683,890,54,147],[1833,50,164,684,909,56,146],[1851,51,165,684,914,58,143],[1860,54,164,684,914,58,142],[1871,59,162,687,910,60,140],[1874,64,157,692,903,62,136]],N=72,M=42,typ=1,flags='boot',exponent=.77)
    # dark boot soles
    u,v=grid(44,7);a=2*pi*u
    x=s*(107+54*sin(a)) 
    z=18+110*cos(a)
    mesh(x,1855+18*v,z,(816+sin(a)*22,1854+v*10),mat=1,wrap=True)
    dome(107*s,1869,18,53,5,110,(826,1860),mat=1,n=36,m=10)
    # tall front-only vamplate on the knee and shin
    u,v=grid(32,83);a=(u-.5)*pi*.91
    y=1270+464*v
    mid,w,f,d=interpolate([[1270,95,58,99,73],[1281,95,59,99,72],[1317,95,56,96,63],[1350,96,54,98,64],[1363,96,65,103,87],[1412,97,60,99,84],[1457,99,56,82,83],[1481,99,60,76,90],[1540,100,57,68,92],[1582,101,52,62,93],[1656,102,45,41,73],[1712,102,41,32,60],[1734,102,41,29,61]],y)
    yy=y-30*(1-abs(sin(a)))*sm(y,1390,1270)-13*cos(a)*sm(y,1675,1734)
    x=s*(mid+w*sin(a));z=f-d*(1-cos(a))+9*(1-abs(sin(a)))+6*g(y,1458,9)+6*g(y,1502,8)
    mesh(x,yy,z,(289+x*.982,yy+3),(mn(870,775+z),mx(1260,yy)),sm(abs(sin(a)),.72,.998),mat=1,reverse=s<0)
    for h in [1305,1409]:
        R=[144,147] if h==1305 else [142,143]
        limb(s,[[h-10,28,R[0],705,852,28,R[0]],[h-7,25,R[1],699,855,25,R[1]],[h+8,26,R[1],701,855,26,R[1]],[h+11,30,R[0],705,852,30,R[0]]],N=6,M=34,typ=1,flags="belt")
    for y0,sp in [(1357,-1),(1424,1)]:
        tube([[s*143,y0+4,26,14],[s*151,y0,14,9],[s*164,y0+sp*21,3,.4]],12,10,lambda u,v,x,y,z,V:(289+s*110+sin(u*2*pi)*6,y0+7*v),1,aspect=.7)
    group=7
    # chains linking the belt to the back buckles
    for k in range(2):
        chainStart=len(parts)
        def chain(t):
            fall=sin(pi*t)
            # The last link meets the lower edge of each belt ring.
            return vec(s*(83+(93+5*k)*fall),1016-9*t+(53+36*k)*fall,
                       -11+(109+5*k*fall)*cos(t*pi))
        # Interlocking elliptical links with alternating orientation.
        lookup=np.linspace(0,1,501)
        long=chain(lookup)
        lengths=np.r_[0,np.cumsum(np.linalg.norm(np.diff(long,axis=0),axis=1))]
        t=np.interp(np.linspace(0,lengths[-1],int(lengths[-1]/7)),lengths,lookup)
        p=chain(t)
        tangents=normalize(np.gradient(p,axis=0))
        side=normalize(np.cross(tangents,[0,1,0]))
        theta=np.linspace(0,2*pi,12)
        for j,(c,d,b) in enumerate(zip(p,tangents,side)):
            if j%2:b=np.cross(d,b)
            q=c+4.45*cos(theta[:,None])*d+2.66*sin(theta[:,None])*b
            cord(*q.T,1.,2,n=5)
        bind_parts(chainStart,"chain"+str(k))
group=13
# Bat wings: separate curved membranes, five supporting spars, and tapered claws
for s in [-1,1]:
    def coords(x,y,depth=0):
        return s*x,y,-106-.48*(x-56)-.00058*(y-638)**2+depth
    def wingUV(x,y):
        top=sel(abs(x)<185,639-1.45*clip(abs(x)-124,0,75),550+1.6*clip(abs(x)-188,0,84))
        return 1245-abs(x)*.961-1,clip(y,top,sel(abs(x)<130,706,sel(abs(x)<215,764,800)))
    def spar(u,v,x,y,z,V):return 1058+5*cos(2*pi*u),603+24*sin(16*v)
    def wingRib(controls):
        tube([[*coords(x,y),r] for x,y,r in controls],12,34,spar,1,s)
    # The bat fingers meet at a single joint. A separate concave panel bridges each pair.
    ribs=[
       [[187,529],[157,578],[128,631],[78,653],[65,675],[65,718]],
       [[186,534],[168,592],[161,665],[154,717],[148,759],[139,785]],
       [[190,529],[179,604],[181,684],[188,746],[194,799],[199,842]],
       [[194,528],[203,587],[215,646],[218,702],[219,759],[218,838]],
       [[194,528],[227,588],[265,650],[273,721],[276,786],[259,898]]]
    for j in range(4):
        u,v=grid(17,51)
        left=C(np.linspace(0,1,6),ribs[j])(v)
        right=C(np.linspace(0,1,6),ribs[j+1])(v)
        xx,yy=np.moveaxis(left+(right-left)*u[:,:,None],2,0)
        bend=sin(pi*u)
        yy-=bend**.72*v**3*[31,38,24,41][j]
        if j==0:
            xx+=10*bend*v**3
            yy-=38*bend*v**4
        x,y,z=coords(xx,yy,8*bend*sin(pi*v))
        lim=[704,765,784,799][j]
        sy=mn(yy,lim+10*sin(pi*u))
        sx=clip(xx,79,254)
        if j==0: sy=mn(sy,698+40*u)
        mesh(x,y,z,(1245-sx,sy),mat=1,wing=s,reverse=s>0)
    wingRib([(52,663,16),(65,663,21),(81,656,22),(125,638,17),(144,607,13),(184,534,11),(190,508,8)])
    wingRib([(183,541,11),(169,596,10),(161,665,8),(154,717,6),(139,785,5),(127,805,.3)])
    wingRib([(190,529,11),(179,604,8),(181,684,7),(188,746,6),(199,842,5),(185,869,.2)])
    wingRib([(194,528,11),(203,587,8),(215,646,8),(218,702,7),(219,759,6),(218,838,3)])
    wingRib([(186,529,11),(199,534,11),(231,597,9),(267,653,10),(274,721,8),(278,782,8),(271,839,7),(260,903,8),(246,936,.3)])
    wingRib([(190,529,13),(188,502,10),(182,483,7),(162,464,.2)])
exec((Path(__file__).resolve().parent/'zipper.py').read_text())
exec((Path(__file__).resolve().parent/'wardrobe.py').read_text())
group=2
outfit(False)
group=3
outfit(True)
# A pleated cape with brocade selvedges and a scalloped, double-banded hem.
# A 7 by 6 lattice in motion.js drives this higher-resolution surface.
group=16
u,v=grid(144,108)
w=2*u-1
width=121+212*v**.86
x=width*w
y=605+26*(1-w*w)+v*(1100-125*w*w)+v**6*10*cos(w*7*pi)
fold=(9+11*v)*cos(6.5*pi*w+v*2.3)+4*sin(13*pi*w-3*v)
z=-86-125*(1-exp(-v*6))-68*v+40*w**2+fold*(.16+.84*sm(v,0,.23))
# Use the dark brocade centre of the corset for the fabric direction.
# Narrow jacquard borders follow each outer edge and the hem.
bu=2560+206+17*w+2.5*sin(7*w*pi)
bv=1448+561+90*v
mesh(x,y,z,(bu,bv),mat=1,reverse=True)
for s in (-1,1):
    for j in (1,5):
        start=j if s<0 else 144-j-2
        sl=(slice(None),slice(start,start+3))
        for dz in (-1.4,1.4):
            mesh(x[sl],y[sl],z[sl]+dz,(2560+207+3*cos(pi*u[sl]*144),1448+530+4*sin(v[sl]*65)),mat=2)
for j in (102,106):
    sl=(slice(j,j+2),slice(None))
    for dz in (-1.4,1.4):
        mesh(x[sl],y[sl],z[sl]+dz,(2560+205+2*sin(u[sl]*64),1448+529+2*cos(v[sl]*250)),mat=2)
# Interleaved data. All texture coordinates stay in the source photograph's space.
V=[];I=[];offs=0
ranges=[];skin_sections=[];finishes=[]
for key in list(range(7))+[15]+list(range(7,15))+[16]:
    for piece,((p,f),grp) in enumerate(zip(parts,groups)):
        if grp!=key:continue
        if piece in bindings:
            name=bindings[piece]
            if skin_sections and skin_sections[-1][2]==name and skin_sections[-1][1]==offs:
                skin_sections[-1][1]+=len(p)
            else:skin_sections.append([offs,offs+len(p),name])
        # The shader and the portable PBR materials share the same surface IDs.
        mat=int(np.median(p[:,11]))
        tag=bindings.get(piece,'')
        kind=1
        if key==0:kind=0
        elif key==1:kind=5
        elif key==14:kind=4
        elif key in [16,9]:kind=7
        elif key==13:kind=6
        elif key==15:kind=0
        elif key in [8,5]:kind=1
        elif key in [3,6,12]:kind=3
        elif key in [4,10] and mat==1:kind=3
        if mat==2:kind=2
        if key in [4,6,7,10] and mat==0 and (tag or key in [7,10]):kind=0
        if key in [4,5] and (tag=='palm' or tag in digits) and mat!=2:kind=1
        if key==4 and tag=='arm' and mat==0:kind=0
        U,VV=p[0,6:8]
        if 1480<=U<2504 and 2090<=VV<3114:
            k=int((U-1480)//256)+4*int((VV-2090)//256)
            kind=[0,1,2,8,8,8,3,3,1,1,1,2,0,0,3,9][k]
        if tag.startswith('chain'):kind=2
        if finishes and finishes[-1][1]==kind:finishes[-1][0]=offs+len(p)
        else:finishes.append([offs+len(p),kind])
        V.append(p);I.append(f+offs);offs+=len(p)
    assert offs and (not ranges or offs>ranges[-1][0]),key
    ranges.append([offs,sum(f.size for f in I)])
import json
rp=root/'rig.json'
rp.write_text(json.dumps({**json.loads(rp.read_text()),"sections":skin_sections,"finishes":finishes},separators=(',',':')))
p=np.vstack(V);f=np.vstack(I).astype('<u4')
print(len(parts),len(p),len(f))
data=np.zeros((len(p),12),dtype='<i2')
data[:,:3]=np.rint(p[:,:3]*12)
data[:,3:6]=np.rint(p[:,3:6]*32767)
data[:,6:10]=np.rint(p[:,6:10]*9)
data[:,10]=np.rint(clip(p[:,10],0,1)*32767)
data[:,11]=p[:,11]+8*p[:,12]
with (root/'vespera.bin').open('wb') as h:
    h.write(struct.pack('<2I',len(p),f.size))
    h.write(data.tobytes())
    h.write(f.tobytes())
    h.write(np.array(ranges,dtype="<u4").tobytes())
