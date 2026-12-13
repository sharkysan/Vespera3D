"""Landmarks are attached once to the rest surface. No image changes with camera angle."""
from geometry import *
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
data=np.load(root/'cache/sculpt.npz')
base=data['p']
faces=data['f']
def align(p):
 x,y,z=p.T
 w=abs(x);s=np.sign(x);f=S(z,55,110)*S(y,1408,1430)
 # The main profile is defined by the landmarks on the rest sculpt.
 # Keep all of these displacements continuous around the eyelids and lip edge.
 orbit=G(w,33,20)*G(y,1534,16)*f
 cheek=G(w,43,21)*G(y,1507,22)*f
 lips=G(y,1467,17)*G(w,0,40)*f
 corner=G(w,26,13)*G(y,1466,16)*f
 jaw=curve(y,[(1402,0),(1424,.16),(1448,.163),(1478,.10),(1512,-.01),(1548,0)])
 X=x*(1-jaw*S(z,3,72))
 X+=s*S(w,0,15)*((.38*(w-33)-1.48)*orbit+5.1*G(w,25,19)*lips-.99*G(w,11,7)*G(y,1503,13)*f)
 # Shorten the chin, soften the mandibular angle, lift cheek pads and eye corners.
 lift=curve(y,[(1350,0),(1400,5),(1420,10.8),(1442,7.6),(1458,2.7),
               (1467,1.9),(1476,1.1),(1493,-3.1),(1503,-2.1),(1525,0),(1550,0)])
 Y=y+lift*S(z,8,88)+orbit*((y-1534)*(-.172)+.155*(w-33)-.26-.72*G(w,22,5))
 Y+=corner*(6.56+.55*s)+1.4*cheek+1.85*G(w,0,10)*G(y,1500,8)*f
 # A curved lower wetline frames the iris. The canthi stay anchored.
 Y-=.86*G(w,33,6.9)*G(y,1529.3,3.4)*f
 # Refine the contour from brow to bridge, then shape the philtrum and chin.
 Z=z+f*curve(y,[(1400,-1),(1420,-5),(1436,-6.0),(1449,-8.4),
              (1459,-10.7),(1467,-9.8),(1475,-10.2),(1487,-9.6),(1497,-11.5),
              (1505,-14.25),(1515,-13.7),(1530,-8.1),(1542,-4.25),(1560,-1.8),(1590,0),(1640,0)])
 Z+=3.35*orbit+4.1*cheek+f*G(w,0,11)*G(y,1504,5)*1.22
 Z+=f*(2.3*G(y,1433,10)*G(w,0,25)+.93*G(w,24,15)*G(y,1470,20))
 Z+=G(y,1498,14)*G(w,21,10)*f*3.6
 X*=1-.203*G(y,1400,52)*S(z,114,53)
 Z-=G(y,1410,36)*S(z,40,73)*S(z,125,89)*11.8
 # Round the apex of the chin and cut a more gradual slope to the jaw.
 Y+=S(z,66,115)*(G(y,1422,20)*(3.4*S(w,4,36)-.7))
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
 x,y,z=p.T;q=abs(x);s=np.sign(x)
 # UVs in the new 1254px portrait. Separate landmarks per side account for
 # slight asymmetry. Parameterise the lip line and the two lid rims independently.
 eye=G(q,33,23)*G(y,1534,17)
 C=curve(y,[(1400,648),(1466,652),(1497,649),(1534,642),(1561,640),(1623,632)])
 width=curve(y,[(1418,5.25),(1440,5.91),(1468,6.63),(1501,6.45),(1534,6.29),(1560,6.35),(1640,6.0)])
 D=curve(y,[(1400,1320),(1419,1260),(1437,1194),(1451,1128),(1458,1082),
          (1467,1008),(1475,958),(1484,916),(1492,886),(1497,853),(1504,816),
          (1515,729),(1525,640),(1529.5,595),(1534,565),(1539.8,536),(1545,503),
          (1554,443),(1567,335),(1597,127),(1620,60),(1645,0)])
 # Keep the width of the alar wings and of the smile independent.
 U=q*width+35*G(q,25,17)*G(y,1466,18)+6.3*G(q,14,11)*G(y,1498,11)
 U+=eye*S(q,0,16)*(2.9*(q-33)-3.6)+G(q,46,13)*G(y,1559,12)*22
 D+=eye*(-.88*(q-33)-s*2.14+1.8)
 D-=4*G(y,1538,4)*G(q,44,5)+3*G(y,1539,5)*G(q,37,7)
 D+=G(y,1534,4)*G(q,22,5)*11
 D+=G(y,1530,7)*G(q,28,7)*1.65
 seam=curve(q,[(0,0),(5,2),(12,6),(16,13),(20,28),(23,51),(25,62),(30,57),(38,20),(50,0)])
 D-=seam*G(y,1465,20)
 D+=8*G(y,1475,5)*G(q,0,4)
 D-=7*G(y,1474,6)*G(q,7,5)
 D-=6*G(y,1497,7)*G(q,10,6)
 cap=curve(D,[(0,48),(145,219),(254,326),(400,396),(525,426),(670,423),
            (828,394),(955,358),(1050,304),(1151,195),(1230,110),(1320,50)])
 wt=S(z,68,105)*S(y,1416,1436)*S(y,1610,1597)*S(U-cap,56,-6)
 U=C+s*(minimum(U,cap)+15*np.tanh(maximum(0,U-cap)/22))
 return V(U,clip(D,103,1240))/1254,wt
def cast(v,t):
 scene=EmbreeScene();m=TriangleMesh(scene,v.astype('f'),t.astype('i'))
 def depth(x,y):
  a=V(x,y,550)
  return 550-scene.run(a.reshape(-1,3).astype('f'),np.array([[0.,0.,-1.]],'f'),query='DISTANCE').reshape(a.shape[:-1])
 return depth
def eyeslashes():
 # Each cornea is a separate surface, with its own radial iris map and limbal ring.
 for side in [-1,1]:
  cx,cy,cz=data['eyes'][int(side<0)]
  u,v=grids(64,42);a=2*pi*(u-.5);b=pi*(v-.5)
  n=V(sin(a)*cos(b),sin(b),cos(a)*cos(b))
  radius=12.24+.44*S(n[...,2],.84,.99)
  pts=V(cx,cy,cz-.47)+radius[...,None]*n
  p=align(pts.reshape(-1,3)).reshape(pts.shape)
  uv=V(.5+pts[...,0]*0+(p[...,0]-30.68*side)/29.9,.5-(p[...,1]-cy-.18)/29.9)
  surface('Eyes',p,[248,247,244],1,uv=uv)
 # Occlude the fine opening between the lips.
 u,v=grids(40,3)
 q=34*u-17
 inner=V(q,1466.9+(v-.5)*4,146.-.019*q**2)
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
  cord('Lashes',line,.105+.31*sin(pi*a)**.4,[26,14,17],3,6)
  for i,t in enumerate(a):
   u=np.linspace(0,1,7)
   length=(2.6+5.85*t)*rng.uniform(.77,1.25)
   end=(t-.4)*side*length*1.38
   P=line[i]+V(end*u+side*(u**2)*.73,length*(-.19*u+.93*u*u),length*(1.28*u-.63*u*u))
   cord('Lashes',P,(.065+.058*t)*(1-u**1.7)+.01,[30,18,18],3,4)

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
   cord('Lashes',plume,.065*(1-curve_t)+.007,[73,43,38],3,4)
  rng.bit_generator.state=source
