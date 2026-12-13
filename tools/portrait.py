"""Landmarks are attached once to the rest surface. No image changes with camera angle."""
from geometry import *
from fit import fit,texel,axis
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
data=np.load(root/'cache/sculpt.npz')
base=data['p']
faces=data['f']
def align(p):
 x,y,z=p.T
 w=abs(x);s=np.sign(x);f=S(z,55,110)*S(y,1408,1430)
 offset_x,offset_y=fit(x,y,z)
 X=x+offset_x
 Y=y+offset_y
 # Narrow the lower jaw progressively along the bone, preserving the cheeks.
 X*=1-.087*G(y,1443,40)*S(w,25,56)*S(z,6,80)
 orbit=G(w,33,20)*G(y,1534,17)*f
 cheek=G(w,42,23)*G(y,1507,22)*f
 # Refine the contour from brow to bridge, then shape the philtrum and chin.
 Z=z+f*curve(y,[(1400,-1),(1420,-5),(1436,-6.0),(1449,-8.4),
              (1459,-10.9),(1467,-9.3),(1475,-10.9),(1487,-10.3),(1497,-12.3),
              (1505,-13.75),(1515,-13.3),(1530,-8.1),(1542,-4.25),(1560,-1.8),(1590,0),(1640,0)])
 Z+=3.35*orbit+4.1*cheek+f*G(w,0,11)*G(y,1504,5)*1.22
 Z+=f*(2.3*G(y,1433,10)*G(w,0,25)+.93*G(w,24,15)*G(y,1470,20))
 Z+=G(y,1498,14)*G(w,21,10)*f*3.6
 X*=1-.203*G(y,1400,52)*S(z,114,53)
 # Shape the side profile in the fitted landmark frame. Keep the tip
 # rounded and give the bridge a gentle dip beneath the brow. Blend the
 # labiomental fold into the chin, with a convex roll through the lower lip.
 Z+=S(z,110,139)*(
      G(X,0,13)*(-2.5*G(Y,1518,14)+.56*G(Y,1495,5)-1.52*G(Y,1485,7))
     +G(X,0,20)*(-1.03*G(Y,1478,5)+.48*G(Y,1470,4)
      +1.2*G(Y,1458,4)-1.09*G(Y,1451,3)
      +1.85*G(Y,1445,4)-.67*G(Y,1438,5)))
 Z-=G(y,1410,36)*S(z,40,73)*S(z,125,89)*11.8
 # Relax shoulders and wrists from the original A-pose.
 arm=S(w,115+maximum(0,1200-y)*.31,157+maximum(0,1200-y)*.31)*S(y,1370,1220)*S(y,615,651)
 # Below the wrist the thumb is still part of the same hand.
 a=arm*(.129+.114*S(y,1100,945))
 X+=s*((w-161)*(cos(a)-1)+(y-1319)*sin(a))
 Y+=(y-1319)*(cos(a)-1)-(w-161)*sin(a)
 Z+=arm*(S(y,1060,804)*24-11)
 # Turn the palms slightly inward and soften the fingertips toward the palm.
 hand=arm*S(y,884,776)
 turn=hand*.33
 cx=238+(791-y)*.131
 cz=88
 X+=s*((abs(X)-cx)*(cos(turn)-1)-(Z-cz)*sin(turn))
 Z+=(w-365)*sin(turn)+(Z-cz)*(cos(turn)-1)
 X-=s*hand*13.7*S(y,748,661)
 Z-=hand*17*S(z,36,134)
 # A subtle counterpose. Keep the heels flat.
 X+=14*S(y,250,950)*S(y,1340,900)
 Y+=x*.032*G(y,925,170)*S(w,237,147)
 Z+=s*12*S(y,825,470)
 return V(X,Y,Z)
def mapping(p):
 x,y,z=p.T
 # All positions are from the fitted rest surface. The UVs stay attached
 # when she smiles, turns or raises her brows.
 U,D=texel(x,y)
 center=axis(y)
 # Unwrap the return of each nostril along its depth. Orthogonal UVs
 # alone stretch a narrow strip of skin across the whole side of the nose.
 U+=np.sign(x)*G(abs(x),15,6)*G(y,1492,10)*clip((144-z)*1.86,-6,26)
 lateral=abs(U-center)
 cap=curve(D,[(0,264),(70,340),(135,392),(218,428),(290,462),
              (430,455),(560,444),(735,414),(870,369),(968,323),
              (1062,263),(1150,178),(1225,82),(1320,55)])
 wt=S(z,65,99)*S(y,1423,1435)*S(y,1599,1574)*S(lateral-cap,16,-45)
 U=center+np.sign(x)*(minimum(lateral,cap)+10*np.tanh(maximum(0,lateral-cap)/16))
 return V(U,clip(D,4,1240))/1254,wt
def cast(v,t):
 scene=EmbreeScene();m=TriangleMesh(scene,v.astype('f'),t.astype('i'))
 def depth(x,y):
  a=V(x,y,550)
  return 550-scene.run(a.reshape(-1,3).astype('f'),np.array([[0.,0.,-1.]],'f'),query='DISTANCE').reshape(a.shape[:-1])
 return depth
def eyeslashes():
 # Each cornea is a separate surface, registered to the same eyelid frame.
 for side in [-1,1]:
  cx,cy,cz=data['eyes'][int(side<0)]
  u,v=grids(96,62);a=2*pi*(u-.5);b=pi*(v-.5)
  n=V(sin(a)*cos(b),sin(b),cos(a)*cos(b))
  radius=12.24+.44*S(n[...,2],.84,.99)
  pts=V(cx,cy,cz-.47)+radius[...,None]*n
  p=align(pts.reshape(-1,3)).reshape(pts.shape)
  uv=V(*texel(p[...,0],p[...,1]))/1254
  surface('Eyes',p,[248,247,244],1,uv=uv)
 # Occlude the fine opening between the lips.
 u,v=grids(40,3)
 q=34*u-17
 inner=V(q,1466.9+(v-.5)*4,144.9-.019*q**2)
 surface('Lashes',align(inner.reshape(-1,3)).reshape(inner.shape),[63,22,26],3,wrap=False)
 # Place real, tapered lash fans along both curves of the upper lid.
 front=cast(base,faces)
 for side in [-1,1]:
  a=np.sort(np.linspace(.03,.993,64)+rng.uniform(-.005,.005,64))
  q=21.95+a*22.84
  y0=curve(q,[(21.95,1533),(22.5,1534.3),(24,1536.2),(26,1537.5),(29,1539),(32,1539.6),(35,1539.7),(38,1539.1),(41,1537.9),(44,1535.5),(44.79,1533.6)])
  y0+=.35
  z0=front(q*side,y0)
  for n in range(14):
   bad=z0<119;y0[bad]+=.13;z0=front(side*q,y0)
  line=align(V(q*side,y0,z0+.03))
  cord('Lashes',line,.08+.165*sin(pi*a)**.4,[26,14,17],3,6)
  for i,t in enumerate(a):
   u=np.linspace(0,1,7)
   length=(1.85+4.65*t)*rng.uniform(.77,1.25)
   end=(t-.4)*side*length*1.38
   P=line[i]+V(end*u+side*(u**2)*.73,length*(-.19*u+.93*u*u),length*(1.28*u-.63*u*u))
   cord('Lashes',P,(.05+.046*t)*(1-u**1.7)+.01,[30,18,18],3,4)

  # Wetline and fine lower lashes gathered into small irregular groups.
  source=rng.bit_generator.state
  q=np.linspace(22.42,44.39,58)
  yy=curve(q,[(22.4,1531.6),(24,1530.95),(26,1530.4),(29,1529.84),
      (33,1529.41),(36,1529.42),(39,1529.66),(41,1530.1),(43,1530.67),(44.4,1531.85)])-.17
  depth=front(q*side,yy)
  for iteration in range(14):
   yy[depth<119]-=.12
   depth=front(q*side,yy)
  lash=align(V(q*side,yy,depth+.025))
  cord('Lashes',lash,.06+.082*sin(np.linspace(0,pi,len(yy))),[169,107,95],3,5)
  for i in range(11,57):
   length=rng.uniform(1.4,3.16)*(.65+.44*i/57.)
   curve_t=np.linspace(0,1,5)
   plume=lash[i]+V(length*curve_t*side*(.8*i/57.-.22+rng.normal(0,.09)),
        -.48-length*curve_t,length*(1.05*curve_t-.43*curve_t**2))
   cord('Lashes',plume,.045*(1-curve_t)+.007,[73,43,38],3,4)
  rng.bit_generator.state=source
