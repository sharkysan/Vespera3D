"""Carved ram horns with annular ridges, grooves, growth lines and bronze cuffs."""
from geometry import *
def crown():
 for s in [-1,1]:
  pts=np.array([[51,1580,48,32],[74,1600,40,35],[101,1615,16,33],
   [124,1614,-18,31],[137,1594,-48,28],[142,1560,-60,25],
   [141,1528,-51,21.7],[139,1505,-28,18.7],[137,1496,3,15.6],
   [145,1502,31,12.4],[161,1516,48,9.9],[176,1533,52,7.1],
   [187,1549,48,4.3],[193,1559,38,.22]],float)
  pts[:,0]*=s
  dist=np.r_[0,np.linalg.norm(np.diff(pts[:,:3],axis=0),axis=1).cumsum()]
  path=CubicSpline(dist/dist[-1],pts,axis=0,bc_type='natural')
  def point(u,v,extra=0):
   p=path(v[:,0])
   A,B,_=frame(p[:,:3],(1,0,0))
   a=2*pi*u
   grain=.33*sin(a*3+v*16)+.21*cos(a*4-v*7)+.067*sin(11*a+v*23)+.06*sin(7*a+43*v)
   stripe=2*pi*(v*26+v*v*6.1)+grain*2.1
   ridge=(.47*cos(stripe)+.14*sin(2*stripe)-.18*cos(2*stripe))
   taper=S(v,.99,.82)
   r=p[:,3,None]+extra+(.88*grain+3.35*ridge+.26*sin(a*13+2.1*grain))*taper
   pos=p[:,None,:3]+r[...,None]*(A[:,None]*cos(a)[...,None]+B[:,None]*sin(a)[...,None])
   tone=(.86+.087*sin(a*7+4*grain)+.44*ridge+.08*grain+.052*cos(a*20+grain*9)+.15*v)*(.58+.42*S(v,0,.53))
   return pos,V(212*tone,174*tone,135*tone)
  u,v=grids(47,334)
  p,c=point(u,v)
  # Follow the growth curve in the original side study. The two
  # circumferential halves meet on the inside and outside ridges.
  bands=np.array([[429,172,46],[433,147,54],[407,112,61],
    [364,90,63],[303,87,60],[249,107,55],[211,154,51],
    [196,214,49],[207,271,45],[236,322,42],[279,360,35],
    [333,377,32],[380,369,26],[411,343,20],[420,306,16],
    [414,268,10],[393,232,2]],float)
  arc=np.r_[0,np.linalg.norm(np.diff(bands[:,:2],axis=0),axis=1).cumsum()]
  sample=CubicSpline(arc/arc[-1],bands,bc_type='natural')
  along=v[:,0]
  cx,cy,half=sample(along).T
  dx,dy,_=sample(along,1).T
  # Project the cross-section onto the outward in-plane normal.
  centre=path(along)[:,None,:3]
  dr=p-centre
  normal=one(V(dy,-dx))
  factor=(dr[:,:,2]*normal[:,0,None]-dr[:,:,1]*normal[:,1,None])/maximum(.01,np.linalg.norm(dr,axis=2))
  shift=factor*half[:,None]*.88
  uv=V((cx[:,None]+shift*normal[:,0,None]-90)/420,
       (cy[:,None]+shift*normal[:,1,None])/420)
  surface('Horns',p,c,7,flip=True,uv=uv)
  for low,high,rad,col in [(.07,.135,1.72,[88,49,23]),(.071,.083,2.8,[212,157,80]),(.123,.135,2.8,[187,128,60]),(.099,.103,2.61,[211,145,64])]:
   u,v=grids(54,8);p,c=point(u,low+(high-low)*v,rad+.64*sin(pi*v))
   surface('Horns',p,col,6,flip=True)
