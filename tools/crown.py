"""Carved ram horns with annular ridges, grooves, growth lines and bronze cuffs."""
from geometry import *
def crown():
 for s in [-1,1]:
  pts=np.array([[54,1587,53,32],[79,1602,44,34],[105,1617,17,32],[125,1612,-17,30],[139,1585,-47,27],[141,1543,-53,23],[139,1507,-32,19.5],[134,1487,6,16.9],[134,1488,48,13],[148,1501,77,10],[164,1526,92,6.9],[181,1542,94,3.4],[193,1547,92,.15]],float)
  pts[:,0]*=s
  dist=np.r_[0,np.linalg.norm(np.diff(pts[:,:3],axis=0),axis=1).cumsum()]
  path=CubicSpline(dist/dist[-1],pts,axis=0,bc_type='natural')
  def point(u,v,extra=0):
   p=path(v[:,0])
   A,B,_=frame(p[:,:3],(1,0,0))
   a=2*pi*u
   grain=.33*sin(a*3+v*16)+.21*cos(a*4-v*7)+.067*sin(11*a+v*23)+.06*sin(7*a+43*v)
   stripe=2*pi*(v*27+v*v*9)+grain*2.1
   ridge=(.47*cos(stripe)+.14*sin(2*stripe)-.18*cos(2*stripe))
   taper=S(v,.99,.82)
   r=p[:,3,None]+extra+(.78*grain+2.67*ridge+.26*sin(a*13+2.1*grain))*taper
   pos=p[:,None,:3]+r[...,None]*(A[:,None]*cos(a)[...,None]+B[:,None]*sin(a)[...,None])
   tone=(.86+.087*sin(a*7+4*grain)+.29*ridge+.08*grain+.052*cos(a*20+grain*9)+.15*v)*(.58+.42*S(v,0,.53))
   return pos,V(191*tone,157*tone,118*tone)
  u,v=grids(47,334)
  p,c=point(u,v)
  surface('Horns',p,c,7,flip=True)
  for low,high,rad,col in [(.07,.135,1.72,[88,49,23]),(.071,.083,2.8,[212,157,80]),(.123,.135,2.8,[187,128,60]),(.099,.103,2.61,[211,145,64])]:
   u,v=grids(54,8);p,c=point(u,low+(high-low)*v,rad+.64*sin(pi*v))
   surface('Horns',p,col,6,flip=True)
