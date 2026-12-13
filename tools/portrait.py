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
 orbit=G(w,33,20)*G(y,1534,17)*f
 cheek=G(w,44,23)*G(y,1504,22)*f
 lips=G(y,1467,15)*G(w,0,36)*f
 corner=G(w,24,14)*G(y,1467,13)*f
 # Slender oval jaw, lifted outer orbital corners, slightly asymmetrical smile.
 X=x*(1-.085*S(y,1410,1472)*S(y,1550,1480)*S(z,10,90))
 X+=s*(.15*(w-33)*orbit+2.8*lips*G(w,22,18)-2.0*G(w,15,9)*G(y,1503,12)*f)
 Y=y+orbit*((y-1534)*(-.119)+.113*(w-33))+corner*(5.65+.38*s)+1.1*cheek
 # Keep the profile planes continuous through the nose, lips, chin and neck.
 Z=z+f*curve(y,[(1400,-3),(1422,-9),(1440,-6),(1460,-9.8),(1474,-9.7),(1493,-8.7),(1504,-8.8),(1513,-6.3),(1532,-1),(1551,1.6),(1577,0),(1612,0)])
 Z+=orbit*3.15+cheek*2.65+G(w,0,10)*G(y,1501,5)*f
 Z+=f*(1.5*G(y,1435,12)*G(w,0,26)-2.8*G(w,28,10)*G(y,1474,18))
 # Ligaments below the chin taper into the sternomastoid.
 X*=1-.178*G(y,1417,52)*S(z,119,57)
 Z-=G(y,1410,32)*S(z,37,73)*S(z,128,89)*10.8
 Y+=2.15*G(w,5,12)*G(y,1499,11)*f
 X+=s*1.65*G(w,14,9)*G(y,1500,10)*f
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
 # Outer and inner cantus, limbus, cupid's bow and alar crest.
 eyes=G(q,33.2,22)*G(y,1534,14)
 mouth=G(y,1467,17)*G(q,0,38)
 U=633.2+x*4.37
 U+=s*((q-33)*1.77+3.25)*eyes
 U+=s*(4.2*G(q,14,11)*G(y,1502,12)+27*G(q,23,14)*mouth)
 U+=3*G(y,1499,10)*G(q,0,19)
 D=curve(y,[(1400,1100),(1418,1047),(1436,996),(1451,936),(1459,911),(1467,870),(1476,835),(1484,808),(1493,783),(1499,760),(1505,730),(1514,682),(1525,604),(1530,566),(1534,542),(1539,518),(1545,491),(1553,455),(1567,390),(1596,217),(1620,160),(1645,80)])
 D+=eyes*(-1.00*(q-33)-3*s-1)+mouth*(-34*G(q,26,10))
 D-=3.2*eyes*S(y,1535,1539)
 D+=1.9*G(y,1465,12)*G(q,2,6)
 # Keep ears, temples and neck out of the hair pixels in the source.
 cap=curve(D,[(50,94),(220,140),(315,182),(409,223),(483,236),(570,265),(668,286),(820,252),(950,190),(1010,109),(1060,55),(1200,47)])
 lateral=abs(U-633.2)
 U=633.2+s*(minimum(lateral,cap)+8*np.tanh(maximum(0,lateral-cap)/14))
 wt=S(z,85,111)*S(y,1417,1434)*S(y,1620,1608)*S(lateral-cap,54,2)
 # Eyelid edges are shaded by the real wetline and lashes. No iris projected on skin.
 return V(U,clip(D,150,1052))/1254,wt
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
  radius=11.86+.44*S(n[...,2],.84,.99)
  pts=V(cx,cy,cz-.83)+radius[...,None]*n
  p=align(pts.reshape(-1,3)).reshape(pts.shape)
  uv=V(.5+pts[...,0]*0+(p[...,0]-cx-.15*side)/30,.5-(p[...,1]-cy-1.72)/30)
  surface('Eyes',p,[248,247,244],1,uv=uv)
 # Place real, tapered lash fans along both curves of the upper lid.
 front=cast(base,faces)
 for side in [-1,1]:
  a=np.sort(np.linspace(.03,.993,64)+rng.uniform(-.005,.005,64))
  q=21.95+a*22.84
  y0=curve(q,[(21.95,1533),(22.5,1534.3),(24,1536.2),(26,1537.5),(29,1539),(32,1539.6),(35,1539.7),(38,1539.1),(41,1537.9),(44,1535.5),(44.79,1533.6)])
  y0+=.68
  z0=front(q*side,y0)
  for n in range(14):
   bad=z0<119;y0[bad]+=.13;z0=front(side*q,y0)
  line=align(V(q*side,y0,z0+.03))
  cord('Lashes',line,.12+.35*sin(pi*a)**.4,[26,14,17],3,6)
  for i,t in enumerate(a):
   u=np.linspace(0,1,7)
   length=(2.2+5.3*t)*rng.uniform(.74,1.22)
   end=(t-.4)*side*length*1.21
   P=line[i]+V(end*u+side*(u**2)*.73,length*(-.19*u+.93*u*u),length*(1.28*u-.63*u*u))
   cord('Lashes',P,(.065+.058*t)*(1-u**1.7)+.01,[30,18,18],3,4)
