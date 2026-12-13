from portrait import *
def dress():
 p=align(base)
 n=normal(p,faces)
 bx,by,bz=base.T
 x,y,z=p.T
 q=abs(bx)
 arm=S(q,125+maximum(0,1200-by)*.31,155+maximum(0,1200-by)*.31)*S(by,1370,1230)*S(by,630,680)
 # Tailored thickness, a lightly tensioned layer across the seams of the suit.
 suit=S(y,1403,1396)
 adj=2.3*suit+.7*S(y,471,443)+1.8*S(y,113,65)
 # Keep the fitted fabric under tension across the bust, soften local detail.
 nb=np.zeros_like(p)
 meshEdges=faces[:,[0,1,1,2,2,0]].reshape(-1,2)
 from scipy.sparse import coo_matrix
 w=coo_matrix((np.ones(len(meshEdges)),meshEdges.T),shape=(len(p),len(p))).tocsr()
 w=w.multiply(1/np.maximum(w.sum(1),1)).tocsr()
 region=G(by,1190,74)*S(bz,72,127)*(1-arm)
 cloth=G(by,816,115)*G(q,0,60)+region
 for j in range(14):p=p+((w@p)-p)*clip(.81*cloth,0,.79)[:,None]
 x,y,z=p.T
 # Princess seams, shaped yoke, boots and sleeves. Distances follow the underlying surface.
 zone=S(z,17,104)
 mid=G(q,0,10)*S(y,843,953)*S(y,1378,1330)*zone
 z+=mid*6
 z+=G(q,0,23)*G(y,1189,81)*zone*10
 relief=1-arm
 panel=q-(54+26*G(y,1200,96)+58*G(y,836,130)+43*G(y,515,211))
 yoke=y-(1246+.697*q-.0013*q*q)
 yoke+=31*G(q,0,13)
 belt=abs(y-969+47*G(q,0,98))
 stripe=abs(panel)*.77
 seam=G(stripe,0,4)*relief+G(yoke,0,6)*relief+G(belt,13,5)*relief
 # Gloves, folded hide boots and hip panels.
 glove=by+(.38*(q-308))-964
 boot=by-476-.34*(q-119)
 gaunt=G(glove,0,6)*arm
 cuff=G(boot,0,8)+G(boot,-19,3)
 trim=maximum(maximum(G(stripe,0,2.7)*.80,G(yoke,0,3.6)*.86)*relief,G(belt,13,3.7)*relief)
 trim=maximum(gaunt,cuff*.82)*suit
 knee=clip(boot/17,0,1)
 leather=maximum(arm,maximum(1-knee,S(belt,20,12)))
 panelin=S(yoke,-4,5)*S(q,159,112)*S(y,1420,1379)
 corded=G(yoke,13,2)+G(yoke,22,2)+G(yoke,33,2)
 # Small, directional compression folds are baked into geometry.
 wrinkle=(G(by,978,126)*arm*.76+G(by,914,70)*(1-arm)+G(by,143,42)*2.3+G(by,510,40)*.7)
 crease=sin(.29*by-.12*q+.037*bz+sin(bz*.063))+.48*cos(.5*by+.14*q)
 adj+=suit*(.34*seam+2.3*gaunt+2*cuff+wrinkle*crease+corded*panelin*.12)
 p+=n*adj[:,None]
 # Smooth out minor ripples in the centre of the fitted garment.
 middle=G(by,1165,133)*G(q,0,39)*S(bz,69,112)
 for j in range(11):p+=((w@p)-p)*middle[:,None]*.75
 p[:,1]-=p[:,1].min()
 # Smoothing broadens fabric boundaries; the fingers keep the source sculpture.
 x,y,z=p.T
 suit=S(by,1403,1397)
 ink=np.array([31,29,38]);plum=np.array([76,36,52])
 c=mix(ink,plum,S(panel,4,-5)*.75*(1-arm)*(1-panelin)*knee)
 c=mix(c,[24,22,29],leather*.88)
 c=mix(c,[91,47,56],corded*panelin*.1)
 c=mix(c,[179,119,62],clip(trim,0,.96))
 k=np.where(suit<.55,0,np.where(trim>.65,6,np.where((leather>.6)|(panelin>.6),4,5)))
 # A single dermal surface connects the jaw to the collar.
 uv,mask=mapping(base)
 skin=V(199+8*S(y,1411,1480),139+8*S(y,1411,1480),115+9*S(y,1411,1480))
 skin=mix(skin,[180,99,79],S(abs(x),69,84)*G(y,1500,51))
 # Store the albedo weight in the third channel of the secondary data.
 c=mix(skin,c,suit)
 # Custom RGB tints are modulated by a separate skin atlas coordinate.
 add('Figure',p,faces,c,k,uv=V(uv[:,0],uv[:,1],mask))
 return p
def collar(p):
 # Fit the choker and collar to the actual neckline using radial ray intersections.
 scene=EmbreeScene();mesh=TriangleMesh(scene,p.astype('f'),faces.astype('i'))
 def point(a,y,offset):
  o=V(180*sin(a),y,26+180*cos(a));d=V(-sin(a),0,-cos(a))
  t=scene.run(o.reshape(-1,3).astype('f'),d.reshape(-1,3).astype('f'),query="DISTANCE").reshape(a.shape)
  return o+(t-offset)[...,None]*d
 u,v=grids(152,18);a=2*pi*(u-.5)
 y=1378+32*v-2.7*cos(a)
 surface('Collar',point(a,y,2.5+1.3*sin(pi*v)),[32,25,32],4)
 a=np.linspace(-pi,pi,217)
 for h,r,col in [(1380,1.3,[166,107,55]),(1383,.5,[236,169,92]),(1406,.65,[206,148,81]),(1409,1.18,[162,104,54])]:
  cord('Collar',point(a,h-2.7*cos(a),3.3),r,col,6,8,init=(0,1,0))
 for t in [-1,1]:
  a=np.linspace(.06,1.21,88)*t
  cord('Collar',point(a,1392+9*sin(abs(a)*4.5),4.),.85,[179,124,64],6)
  for a in np.arange(.27,2,.227)*t:
   loc=point(np.array([a]),np.array([1392.]),5)[0]
   ball('Collar',loc,1.57,[202,139,74])
 _,j,z=point(np.array([0.]),np.array([1390.]),5.)[0]
 for j0,r,d,c,k in [(1390,10.,0,[121,76,36],6),(1390,8.4,2,[218,150,85],6),(1390,6.8,4,[118,15,35],8)]:
  ball('Collar',[0,j0,z+d],np.array([r,1.24*r,r*.61]),c,k,22,14)
 for a in np.linspace(0,2*pi,23):
  ball('Collar',[8.1*sin(a),1390+10.4*cos(a),z+4.35],.79,[221,153,91],6,8,6)
def piping(p):
 # Sew continuous piping along curves sampled on the garment, independently of tessellation.
 from scipy.ndimage import gaussian_filter1d
 front=cast(p,faces)
 back=cast(p*[1,1,-1],faces)
 gold=[183,119,60];edge=[118,77,41];black=[24,20,23]
 for side in [-1,1]:
  for sign,depth in [(1,front),(-1,back)]:
   def sew(x,y,r,col,metal=True,raise_=0):
    z=depth(x,y)
    assert z.min()>-170,(x[z< -170],y[z< -170])
    cord('Passementerie',V(x,y,sign*(gaussian_filter1d(z,1)+raise_)),r,col,6 if metal else 4,7)
   y=np.linspace(929,1344,156)
   x=side*(54+25*G(y,1200,96)+58*G(y,836,130))+14*S(y,250,950)*S(y,1340,900)
   for w,r,c,k in [(0,3,black,False),(0,1.11,gold,True),(4,.8,edge,True)]:sew(x+side*w,y,r,c,k,2.6 if k else 0)
   x=side*np.linspace(0,166,110)
   y=1246+.697*abs(x)-.0013*x*x-31*G(x,0,17)
   for h,r,c,k in [(0,4,black,False),(1,1.92,gold,True),(6,1,edge,True),(12,.84,gold,True),(22,.72,edge,True)]:
    sew(x,y+h,r,c,k,3.3 if h==1 else .9)
   for i in range(5,len(x)-5,5):
    pos=x[i];h=y[i]+17
    ball('Passementerie',[pos,h,sign*float(depth(pos,h))],2.05,gold,6,8,6)
   x=side*np.linspace(0,128,97)+14
   y=969-47*G(x-14,0,98)
   for w in [-1,1]:
    for h,r,c in [(13,2.3,edge),(10,.84,gold),(16,.61,gold)]:
     sew(x,y+h*w,r,c,True,.9)
   for i in range(9,len(x)-4,9):
    ball('Passementerie',[x[i],y[i],sign*float(depth(x[i],y[i]))],2.35,gold,6,9,6)
 for y0,x0,r in [(1234,0,10),(1207,0,5),(1190,1,3.5),(925,14,17)]:
  z=float(front(x0,y0))
  for dr,dz,c,k in [(1.2,.9,black,4),(1,3.5,gold,6),(.8,5.6,edge,6),(.62,7.3,[105,12,26],8)]:
   ball('Passementerie',[x0,y0,z+dz],np.array([r,1.46*r,.44*r])*dr,c,k,18,12)
def shoes():
 # Sculpted vamp over each foot with a raised heel and welt.
 for s in [-1,1]:
  u,t=grids(44,84)
  z=-101+279*t
  width=curve(z,[(-101,1),(-94,25),(-68,36),(-11,43),(53,49),(94,50),(143,44),(167,31),(178,1)])
  center=curve(z,[(-101,124),(-68,126),(-45,127),(10,139),(70,153),(100,155),(177,149)])
  h=curve(z,[(-101,14),(-95,55),(-81,83),(-60,111),(-27,125),(6,116),(43,94),(83,70),(114,52),(147,42),(168,36),(178,14)])
  def point(tau,z,wide,center,h):
   x=s*(center+wide*sin(tau))
   y=11+maximum(0,cos(tau))**.72*(h-11)+minimum(0,cos(tau))*13
   return V(x,y,z+s*12)
  surface('Boots',point(2*pi*u,z,width,center,h),[33,28,32],4,flip=s>0)
  a=2*pi*u
  for low,high,off,col,k in [(-15,9,2.,[21,17,17],4),(9,13,1.7,[58,40,28],4),(8,10,2.6,[148,98,52],6)]:
   y=low+t*(high-low)
   x=s*(center+(width+off)*np.sign(sin(a))*abs(sin(a))**.35)
   # Trace the left edge up the length of the boot, then the right edge back.
   zz=np.r_[z[:,0],z[::-1,0]]
   xx=np.r_[center[:,0]+width[:,0]+off,center[::-1,0]-width[::-1,0]-off]
   xx=np.r_[xx,xx[:1]];zz=np.r_[zz,zz[:1]]
   X=np.tile(xx,(4,1));Z=np.tile(zz,(4,1))
   Y=low+np.linspace(0,1,4)[:,None]*(high-low)+4*G(Z,1,31)
   surface('Boots',V(s*X,Y,Z+s*12),col,k,flip=s<0)
  u,v=grids(2,84)
  surface('Boots',V(s*(center[:,:3]+(width[:,:3]+2)*(2*u-1)),-15+4*G(z[:,:3],1,31),z[:,:3]+s*12),[20,17,16],4,wrap=False)
  for zz in [52,85]:
   q=np.linspace(0,1.6,27)
   idx=np.argmin(abs(z[:,0]-zz))
   a=np.linspace(-1.47,1.47,45)
   for offset,r,col,k in [(0,5,[26,19,20],4),(-5,1.2,[167,107,51],6),(5,1.2,[167,107,51],6)]:
    idx=np.argmin(abs(z[:,0]-zz-offset))
    cord('Boots',point(a,zz+offset,width[idx,0]+1,center[idx,0],h[idx,0]+2),r,col,k)
