"""Continuous sculpted hands. Coordinates across the palm go from little finger to thumb.
The same surface, nail beds and weight boundaries serve all three sleeves.
"""
from scipy.ndimage import map_coordinates
from functools import lru_cache
def contour(field,origin,pitch):
    # One vertex at the mean of the crossings of the twelve edges of each cell.
    # Connect those cells around each crossing to obtain a closed surface.
    accum=np.zeros((*field.shape,4));rings=[]
    for j in range(3):
        a,b,c=np.roll(np.eye(3,dtype=int),-j,axis=0)
        at=np.argwhere(np.diff(np.signbit(field),axis=j))
        lo,hi=[field[tuple(k.T)] for k in (at,at+a)]
        xyz=at+(lo/(lo-hi))[:,None]*a
        ring=np.stack([at,at-b,at-b-c,at-c],axis=1)
        for pos in ring.transpose(1,0,2):
            accum[tuple(pos.T)]+=np.c_[xyz,np.ones(len(xyz))]
        ring[lo>0]=ring[lo>0,::-1]
        rings.append(ring)
    valid=accum[...,3]>0
    indices=np.cumsum(valid).reshape(valid.shape)-1
    points=accum[valid];points=points[:,:3]/points[:,3:]
    quad=indices[tuple(np.vstack(rings).transpose(2,0,1))]
    faces=quad[:,[0,1,2,0,2,3]].reshape(-1,3)
    grad=np.stack([map_coordinates(d,points.T,order=1) for d in np.gradient(field)],axis=-1)
    assert np.all(np.isfinite(grad))
    return points*pitch+origin,normalize(grad),faces

# (dorsal offset, height, transverse offset, radius). The fingers form a
# shallow arch and rest in progressively more flexion towards the little finger.
paths=[
[[-3,1137,-25,9.5],[-2,1152,-27,8.2],[-3,1165,-29,7.2],[-5,1173,-30,7.55],[-10,1186,-31,6.45],[-16,1196,-31,5.6]],
[[2,1137,-9,10.3],[2,1156,-9,9.1],[1,1175,-10,8],[-1,1183,-10,8.6],[-6,1199,-10,7.3],[-8,1204,-10,7.45],[-14,1215,-10,6.35]],
[[3,1136,9,11],[4,1155,9.5,9.5],[3,1176,10,8.4],[2,1186,10,8.99],[-2,1203,10,7.7],[-4,1209,10,7.85],[-9,1222,10,6.7]],
[[1,1133,26,11],[1,1152,28,9.5],[1,1172,29.5,8.1],[0,1181,30,8.6],[-3,1197,30.7,7.45],[-4,1201,31,7.6],[-7.5,1213,31,6.6]],
[[-5,1108,18,15.5],[-9,1122,30,14],[-13,1130,40,11.8],[-16,1140,48,10.6],[-18,1152,53,9.4],[-18,1161,54,9.5],[-16,1174,53,7.9]]]
def union(a,b,r):
    return mn(a,b)-.25*mx(0,r-abs(a-b))**2/r
def hand_space(p,s,vector=False):
    h,y,w=p.T
    x=cos(.54)*h-sin(.54)*w
    z=sin(.54)*h+cos(.54)*w
    if not vector:x+=211;z+=25
    return vec(s*x,y,z)
@lru_cache(None)
def palm_shape(style):
    step=2.12
    origin=np.array([-40.,1040.,-52.])
    h,y,w=np.meshgrid(*[np.arange(a,b,step) for a,b in zip(origin,[41,1243,74])],indexing='ij')
    # Cross-sections with a shallow cup on the palmar side. Two fat pads and a
    # tapering thumb saddle blend into the palm below the metacarpals.
    W,H,CW,CH=interpolate([[1056,21,15,-2,-8],[1076,29,20,-2,-7],
        [1093,28,18.7,-1,-4],[1105,30,17.7,-1,-2],[1126,35,16,0,0],
        [1143,36.5,13.2,0,.8],[1151,35.7,10.8,.6,1.2],[1157,29,7,2,1],[1161,12,2,4,0]],clip(y,1056,1161))
    W-=4*sm(y,1105,1080);H-=1.5*sm(y,1100,1083)
    n=w-CW
    arch=(2.8-5.2*(n/36)**2)*sm(y,1095,1140)
    bulge=2.6*g(n,-24,11)*g(y,1125,27)+4.7*g(n,19,13)*g(y,1119,22)
    u=h-CH-arch+bulge*.5
    expo=2+.68*sm(y,1083,1123)
    field=((abs(n/W)**expo+abs(u/(H+bulge*.5))**expo)**(1/expo)-1)*H
    field=mx(field,mx(1059-y,y-1159+4*g(w,-27,12)))
    nearest=np.full(y.shape,60.)
    label=np.zeros_like(y,dtype='i1')
    for j,rows in enumerate(paths):
        d=np.full(y.shape,90.)
        for p,q in zip(rows,rows[1:]):
            a,b,c,r=p
            da,db,dc,dr=np.subtract(q,p)
            t=clip(((h-a)*da+(y-b)*db+(w-c)*dc)/(da*da+db*db+dc*dc),0,1)
            dist=sqrt((h-a-da*t)**2+(y-b-db*t)**2+(w-c-dc*t)**2)-r-t*dr
            d=mn(d,dist)
        if j<4:
            # Preserve air between neighbouring proximal joints, including
            # the extra thickness of the glove. This also keeps the skinning
            # on one finger from pulling a strip of the next one when waving.
            d+=sm(y,1147,1162)*sm(y,1202,1187)*(.68+.66*(style==1)+.92*(style==0)*sm(y,1174,1171))
        label[d<nearest]=j
        nearest=mn(nearest,d)
        field=union(field,d,(9 if j==4 else 6)*sm(y,1158 if j==4 else 1153,1118 if j==4 else 1138)+.88)
    hem=np.array([1165,1169,1171,1166,1146])[label]
    if style==0:field-=(.64+.42*g(y,hem-2,1.6))*sm(y,hem+1,hem-1)
    if style==1:field-=.48
    # Three low raised seams on the glove back, tapering towards the wrist.
    if style!=2:
        for w0 in (-19,0,19):
            field-=1.1*g(w,w0*(.55+.45*sm(y,1095,1148)),1.8)*g(y,1118,21)*sm(h,6,13)
    # Shallow palm lines, knuckle folds and extensor tendons.
    field+=sm(h,-2,-11)*(.74*g(y,1141-.24*w,1.22)*g(w,-5,23)+.68*g(w,4+.023*(y-1126)**2,1.4)*g(y,1126,20))
    for j,row in enumerate(paths[:4]):
        field-=.88*g(w,row[1][2]*(.47+.53*sm(y,1084,1150)),2.3)*g(y,1133,22)*sm(h,4,10)
        field+=.46*g(y,row[3][1]-3,1.3)*g(w,row[3][2],8)
    p,norm,faces=contour(field,origin,step)
    lab=map_coordinates(label,((p-origin)/step).T,order=0)
    # No triangle should connect two fingers beyond the webbing.
    joins=np.ptp(lab[faces],axis=1)>0
    assert np.all(p[faces[joins],1].mean(1)<1164)
    return p,norm,faces,lab
def hand(s,style):
    p,norm,faces,j=palm_shape(style)
    h,y,w=p.T
    tip=np.array([1165,1169,1171,1166,1146])[j]
    leather=sm(y,tip+1,tip-1) if style==0 else 0*y+float(style==1)
    fx=2650.8+.085*w+.036*h;fy=1946+(y-1110)*.31
    dark=2706+.12*w+1.3*sin(.28*h)
    darkY=806+(y-1140)*.118
    crease=sm(h,-3,-10)*(.32*g(y,1141-.24*w,1.44)*g(w,-5,25)+.28*g(w,4+.023*(y-1126)**2,1.75)*g(y,1126,20))
    crease+=.24*sm(y,1100,1155)*sm(y,1176,1159)*sm(h,1,-9)
    for j0,row in enumerate(paths[:4]):
        crease+=.2*g(y,row[3][1]-3,1.5)*g(w,row[3][2],8)
    if style==2:
        dark=2694+.027*w;darkY=1448+581+.1*h
        leather=crease
    if style==0:
        leather=mx(leather,.42*crease)
    attrs=vec(fx,fy,dark,darkY,leather,leather>.5,0)
    if s<0:faces=faces[:,::-1]
    # Retain the exact nearest bone label at the webbing even after the tips
    # flex inward. Contiguous ranges share indices on their boundary.
    j=np.where(y<1110,5,j)
    order=np.argsort(j,kind="stable")
    idx=np.argsort(order)
    verts=np.c_[hand_space(p,s),hand_space(norm,s,True),attrs]
    for tag in range(6):
        ids=order[j[order]==tag]
        groups.append(group)
        parts.append((verts[ids],idx[faces] if tag==0 else faces[:0]))
        bind_parts(len(parts)-1,digits[tag] if tag<5 else 'arm')

    # Inset rose nail plates wrap around each distal phalanx.
    if style!=1:
        for j,rows in enumerate(paths):
            a,b=np.array(rows[-2:]).T[:3].T
            r=rows[-1][3]
            tangent=normalize(b-a)
            across=normalize(np.cross([1.,0.,.58 if j==4 else 0.],tangent))
            out=normalize(np.cross(tangent,across))
            u,v=grid(10,9)
            t=(u*2-1)*.715
            long=(v*1.87-1.27)*(.34+.66*sqrt(1-(t/.73)**4))
            height=sqrt(mx(.015,1.07-t*t-mx(long,0)**2))-.113*long
            coords=b+r*(across*t[...,None]+tangent*long[...,None]+out*height[...,None])
            x0,y0,z0=hand_space(coords.reshape(-1,3),s).T
            mesh(x0.reshape(t.shape),y0.reshape(t.shape),z0.reshape(t.shape),
                 (292+2*t,484+v*2),mat=2,reverse=s>0)
            bind_parts(len(parts)-1,digits[j])
    # Low-profile inset rivets on the back of the fingerless glove.
    if style==0:
        for w0 in [-24,-8,9,25]:
            y0=1143-4*(w0/26)**2
            q=np.argmin((w-w0)**2+(y-y0)**2+1000*(h<5))
            x0,y0,z0=hand_space(p[[q]],s)[0]
            dome(x0,y0,z0,2.8,2.7,2.8,(232,1015),mat=2)
    # Tuck a lining into the cuff to close the open sleeve at every angle.
    u,v=grid(40,7);a=2*pi*u
    r=1.01-.69*v
    if style==0:
        mesh(s*(203+23*r*sin(a)),1087-10*sin(a)-7*v,19+33*r*cos(a),
            (2706+4*sin(a),802+3*v),mat=1,wrap=True,reverse=s<0)
    else:
        mesh(s*(208+23*r*sin(a)),1102-7*v,24+28*r*cos(a),
             ((2764+4*sin(a),1968+3*v) if style==2 else (2706+4*sin(a),802+3*v)),mat=1,wrap=True,reverse=s<0)
