"""Parted, layered groom. Cubic centre lines, elliptical locks and tapered flyaways."""
from geometry import *
def strand(controls,side,rad,aspect=.67,n=9,m=48,fly=5):
 p=np.array(controls,float)
 # Soften the centre part so the crown follows the skull in elevation.
 p[:,1]+=S(p[:,1],1558,1620)*curve(p[:,2],[(-70,1),(-10,1),(42,-5),(63,-4),(102,9),(119,11),(144,0)])
 # Sweep the temple hair out past the full brow and over the ear.
 p[:,0]+=S(p[:,0],21,58)*G(p[:,1],1528,78)*S(p[:,2],40,111)*11.7
 p[:,2]-=S(p[:,0],48,75)*G(p[:,1],1525,70)*S(p[:,2],52,118)*15.
 # Tuck the front curtain behind the cheek. Follow a smooth arc from
 # the forehead over the temple, then wave back towards the shoulder.
 x,y,z=p.T
 tuck=curve(y,[(1220,0),(1372,10),(1408,26),(1459,45),(1495,47),
               (1524,25),(1557,13),(1581,7),(1605,0),(1660,0)])
 sweep=S(x,22,49)*S(z,22,112)
 p[:,2]-=tuck*sweep
 p[:,0]+=S(x,34,58)*G(y,1460,74)*sweep*4.5
 # The light flyaways settle with the rest of the curl at the throat.
 # Avoid a diagonal fan of loose ends between the chin and the collar.
 if rad < 5:
  p[:,2]-=S(p[:,2],51,115)*G(y,1366,62)*(30 if rad<1.5 else 16)
 p[:,0]*=side
 d=np.r_[0,np.linalg.norm(np.diff(p,axis=0),axis=1).cumsum()]
 path=CubicSpline(d/d[-1],p,axis=0,bc_type="natural")
 t=np.linspace(0,1,m+1)
 P=path(t)
 v=one(path(t,1))
 # Parallel transport the ribbon frame along the groom.
 A=np.empty_like(P);A[0]=one(np.cross(v[0],[0,0,1]))
 for j in range(1,len(A)):A[j]=one(A[j-1]-v[j]*np.dot(v[j],A[j-1]))
 B=np.cross(v,A)
 phase=rng.uniform(0,pi*2)
 a=phase*.43+.45*sin(t*9+phase)+.5*sin(t*4.5)
 tap=(.18+.82*S(t,0,.1))*(1-.32*S(t,.27,.8))*(1-S(t,.7,1))**.62+.016
 radius=rad*tap
 u,q=grids(n,m)
 phi=2*pi*u
 r=radius[:,None]*(1+.08*sin(3*phi+phase)+.033*sin(6*phi+q*7))
 T=cos(a[:,None])*A+sin(a[:,None])*B
 K=cos(a[:,None])*B-sin(a[:,None])*A
 def offsets(angle):
  return cos(angle)[...,None]*T[:,None,:]+aspect*sin(angle)[...,None]*K[:,None,:]
 loc=P[:,None,:]+r[...,None]*offsets(phi)
 val=rng.uniform(20,36)*(1+.21*cos(5*phi+phase)+.13*sin(q*8+phase))
 col=V(val*1.03,val*.82,val*.86)
 tex=V(u*(.64 if n>5 else .3)+.13,q)
 surface('Hair',loc,col,2,uv=tex)
 # Free fibres follow different phases of the wave and end beyond the lock.
 for j in range(fly):
  phi0=rng.uniform(0,2*pi)
  b=phi0+.42*sin(t*12+phase)+.35*sin(t*6+phi0)
  a=offsets(b[:,None])[:,0]
  orbit=radius*(.89+rng.uniform(.01,.38))
  flyout=rng.uniform(.5,5.3) if j else rng.uniform(5,12)
  surge=flyout*(S(t,.12,.75)*(.5+.46*sin(t*19+phi0))+.28*sin(t*pi)**2)
  start=P+a*(orbit+surge)[:,None]+v*(rng.uniform(-18,18)*S(t,.4,1))[:,None]
  w=rng.uniform(.082,.43)*(.1+.9*S(t,0,.1))*(1-S(t,.81,1))
  z=one(np.cross(v,a))
  pad=w[:,None]*z
  points=np.stack((start-pad,start+pad),axis=1)
  val=rng.uniform(15,40)
  surface('Hair',points,[val*.89,val*.86,val],2,n=one(np.repeat(a[:,None,:],2,axis=1)),wrap=False)
def style():
 # Underlayer follows the cranium and occiput.
 u,v=grids(108,49)
 a=pi*(2*u-1)
 border=1522+91*S(cos(a),.07,.94)-59*S(cos(a),.21,-.66)
 y=1648-(1648-border)*v
 scale=sqrt(maximum(.0001,1-((maximum(y,1552)-1552)/96)**2))
 rear=1-S(cos(a),.24,.95)
 x=(83+1.9*sin(13*a+3*v))*scale*sin(a)
 z=46+scale*cos(a)*(91+13*rear)+3*cos(12*a+v)
 surface('Hair',V(x,y,z),[10,9,12],2,flip=True,uv=V(u,v))
 # Keep scalp coverage over the crown, right up to the narrow centre part.
 x,t=grids(44,50)
 x=23*(2*x-1)
 a=t*1.73+.58
 y=1552+95*sin(a)
 z=46+101*cos(a)
 crown=V(x,y-0.006*x*x,z-.009*x*x)
 shade=18+6*cos(x*4)+3*sin(7*x+t)
 surface('Hair',crown,V(shade,shade*.85,shade*.86),2,uv=V((x+23)/46,t),wrap=False)
 for s in [-1,1]:
  # Round the crest between the side lengths and the front curtain.
  state=rng.bit_generator.state
  for i in range(18):
   u=i/17
   d=rng.uniform(-2.4,2.4)
   a=1605+34*u+d
   strand([[.51,1598+40*u,131-67*u],[11,a+2.5,138-65*u],
       [28,a+7,137-66*u],[45,a+1,130-61*u],
       [66,1580+32*u,127-66*u],[75+6*u,1548+27*u,118-61*u],
       [74+10*u,1512+22*u,121-59*u],[68+15*u,1476+17*u,117-56*u],
       [73+21*u,1439+16*u,110-48*u]],s,rng.uniform(1.1,4.8),.66,7,46,4)
  rng.bit_generator.state=state
  # Stagger short top locks to soften the crown in silhouette.
  for j in range(18):
   k=j/17
   u=rng.uniform(0,1)
   it=rng.uniform(-2,2)
   strand([[.6,1629+5*k,78-15*k],[13,1643+5*k,99-23*k],
     [26,1641+4*k,109-20*k],[46,1624+9*k,113-19*k],
     [57,1601+12*k,110-17*k],[68,1569+7*k,104-19*k],
     [76+it,1531,103-17*k],[74+it,1475,92-20*k]],s,2.5+2*u,.7,6,35,3)
  rng.bit_generator.state=state
  # Wavy locks fan out from a central part into the front curtain.
  for i in range(21):
   a=i/20
   d=14*a+rng.uniform(-4,5)
   wave=rng.uniform(0,2*pi)
   q=rng.uniform(-4,4)
   end=rng.uniform(1248,1327)+9*s
   h=sin(9*a)*3
   points=[[1.25,1596+40*a,129-74*a],[16+d*.4,1611+35*a,130-74*a],
    [48+d*.43,1598+33*a,125-60*a],[62+d,1574+34*a,119-66*a],
    [65+d*1.8+q,1548+23*a,113-57*a],[72+d*1.45+q,1521+16*a,112-57*a],
    [65+d*2+q,1496+8*a,112-59*a],[61+d*2.65+q,1467,108-51*a],
    [70+d*2.41+h,1435,104-38*a],[72+2.14*d+q,1404,91-39*a],
    [66+2.46*d+6*sin(wave),1379,92-31*a],[77+d*2+8*sin(wave+1),1346,102-24*a],
    [66+2.5*d+12*sin(wave),.54*end+605,122-21*a],
    [59+2.7*d+16*cos(wave),end,133-15*a]]
   points[-2][1]=.5*(1346+end)
   for j in range(2,len(points)):
    points[j][0]+=sin(j*1.52+wave)*(1.4+j*.24)
    points[j][2]+=cos(j*1.4+wave)*(1.8+j*.23)
   strand(points,s,rng.uniform(7.6,13),.71,10,54,7)
  # Sweep the side lengths behind the shoulders.
  for i in range(31):
   t=i/30
   phi=t*pi*.56
   x=94*cos(phi)
   z=31-110*sin(phi)
   q=rng.uniform(-6,6);d=rng.uniform(-12,12);phase=rng.uniform(0,pi*2)
   end=rng.uniform(1248,1328)
   pts=[[1,1639-17*t,72-94*t],[21*cos(phi),1651-23*t,65-97*t],
    [48*cos(phi),1640-20*t,60-113*t],[72*cos(phi),1611,50-112*sin(phi)],
    [87*cos(phi)+q,1575,z+8],[x+q,1532,z+6],[x+q,1490,z],
    [x+q,1450,z-9],[x*1.12+d,1408,minimum(-12,z-11)],
    [x*1.22+d,1360,minimum(-73,z-12)],
    [x*1.21+d,(1360+end)*.5,minimum(-89,z-24)],
    [x*1.27+d,end,minimum(-91,z-33)]]
   for j in range(4,len(pts)):
    pts[j][0]+=sin(phase+j*1.54)*(.79*j)
    pts[j][2]+=cos(phase+j*1.48)*(.82*j)
   strand(pts,s,rng.uniform(10.5,16),.86,9,47,4)
  # Fine wisps and baby hair silhouette the hairline at the temples.
  for i in range(28):
   k=i/28
   x=rng.uniform(2,19)
   off=rng.uniform(-5,7)
   strand([[x,1592+7*k,127+off*.36],[14+11*k,1601+6*k,132+off*.38],[33+7*k,1601+10*k,127+off*.2],
     [49+6*k,1583+10*k,121+off],[59+6*k,1553+14*k,118+off],[64+12*k,1522+18*k,109+off],
     [64+9*k,1494+8*k,109+off],[59+13*k,1473+14*k,103+off]],s,rng.uniform(.14,1.1),.57,4,28,1)
  # Irregular fine root fibres along the centre part. A few of the
  # shortest wisps spread across the brow line below the swept-back hair.
  state=rng.bit_generator.state
  for j in range(50):
   u=j/49
   drift=rng.uniform(-2,2)
   jitter=rng.uniform(-2,4)
   strand([[.15+.57*u,1594-2*u+jitter,133+drift],
      [5+u*3,1598+3*u+jitter,137+drift],
      [17+u*7,1600+3*u+jitter,135+drift],
      [38+u*6,1594+5*u+jitter,126+drift],
      [49+7*u,1573+11*u+jitter,119+drift],
      [58+6*u,1548+14*u+jitter,117+drift],
      [64+u*5,1527+14*u,109+drift]],s,rng.uniform(.14,.56),.63,4,25,1)
  rng.bit_generator.state=state
  # Short, overlapping root strands follow the centre part. No hard hairline.
  oldstate=rng.bit_generator.state
  for j in range(54):
   a=j/53; offset=rng.uniform(-2,2)
   end = rng.uniform(56,77)
   points=[[.12+a*.71,1594+19*a+offset,132-11*a],
     [3+3*a,1597+21*a+offset,135+offset-9*a],
     [19+6*a,1601+20*a+offset,134+offset-10*a],
     [40+6*a,1598+9*a+offset,124+offset-4*a],
     [52+10*a,1570+15*a+offset,120+offset-7*a],
     [end,1527+17*a+offset,109-6*a]]
   strand(points,s,rng.uniform(.45,2.3),.7,4,26,1)
  rng.bit_generator.state=oldstate
  # A handful of face framing tendrils break up the heavy side lengths.
  for i in range(11):
   k=i/10
   jitter=rng.uniform(-3,2)
   strand([[2,1614,123],[27,1610,132],[47+3*k,1589,133],
       [55+6*k+jitter,1562,128],[60+7*k+jitter,1532,120],
       [60+7*k+jitter,1502,122],[53+6*k+jitter,1475+10*k,121],
       [56+5*k+jitter,1447+10*k,117],[63+13*k,1418+15*k,120],
       [57+14*k,1402+15*k,121],[53+9*k,1370+20*k,126]],s,rng.uniform(.33,1.3),.65,5,42,3)
  rng.bit_generator.state=oldstate
  # Loose flyaway curls above the cheek. Keep the eyebrow and jaw clear.
  for j in range(13):
   k=j/12
   depth=6*sin(14*k)+rng.uniform(-2,3)
   strand([[8,1604,132],[38,1605,135],[58+5*k,1587,134],
       [60+k*6,1560,125+depth],[61+6*k,1528,124+depth],
       [62+5*k,1498,127+depth],[64+5*k,1464+4*k,114+depth],
       [64+7*k,1426+18*k,116+depth],[71+k*8,1392+11*k,117+depth],
       [61+k*12,1350+k*22,129+depth]],s,rng.uniform(.16,.83),.58,4,55,2)
  rng.bit_generator.state=oldstate
  # Wisps crossing the temples, finer than the main locks.
  for i in range(8):
   a=rng.uniform(-4,6)
   strand([[1,1600,119],[33,1614,132],[57,1583,130],[62+a,1548,122],
      [64+a,1514,118],[58+a,1486,118],[62+a,1462,104],[76+a,1427,106],
      [67+2*a,1380,107],[67+3*a,1322+i*12,123]],s,rng.uniform(1.15,3.3),.64,6,45,3)
