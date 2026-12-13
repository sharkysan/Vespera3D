"""Surface coordinates used to bake the two photographic material references."""
from geometry import *
from fit import axis,texel

def unwrap(p,faces):
 x,y,z=p.T
 w=abs(x)
 # Unroll the face around the temples. Extra chart area on either side of
 # the nose avoids streaks from projecting the entire head onto one plane.
 radius=7.48*w+S(w,0,36)*4.68*(142-z)+1.78*G(y,1493,22)*S(w,0,12)*S(w,35,12)*(156-z)
 U=1024+np.sign(x)*radius
 Vv=618+(1510-y)*6.85
 # Feather only at the hairline, ear and underside of the jaw.
 weight=S(z,43,77)*S(y,1416,1434)*S(y,1598,1575)*S(radius,995,905)
 # Front chart follows the original eyelid edges, lip seam and cupid's bow.
 u,v=texel(x,y+G(y,1468,8)*G(w,24,11)*1.25)
 centre=axis(y)
 cap=curve(v,[(0,264),(70,340),(135,392),(218,428),(290,462),
              (430,455),(560,444),(735,414),(870,369),(968,323),
              (1062,263),(1150,178),(1225,82),(1320,55)])
 lateral=abs(u-centre)
 u=centre+np.sign(x)*(minimum(lateral,cap)+10*np.tanh(maximum(0,lateral-cap)/16))
 # Profile measured in the perpendicular camera, registered at the tip,
 # base of nose, outer eye corner and chin. Re-use on both half-heads.
 sv=curve(y-G(y,1494,9)*S(z,127,154)*1.15,[(1410,1230),(1428,1177),(1436,1125),(1445,1047),
   (1452,990),(1464,897),(1473,839),(1483,757),(1488,723),
   (1494,677),(1518,521),(1533,420),(1557,246),(1591,21),(1613,8)])
 su=z*7.23+G(w,12,8)*G(y,1489,6)*14
 # Keep the sampling footprint within the skin silhouette below the jaw.
 jaw=curve(sv,[(0,551),(332,473),(770,410),(957,479),(1095,660),
              (1151,795),(1200,848),(1254,865)])
 edge=curve(sv,[(0,942),(290,975),(412,959),(560,1032),(681,1114),
    (710,1108),(751,1026),(789,1001),(841,1018),(901,981),
    (956,993),(1014,950),(1120,951),(1177,897),(1254,889)])
 # The source mouth ends at the commissure. Restrict cheek texels to
 # the area outside its smile crease. Keep the other lip print out.
 su=minimum(su,819+250*S(abs(sv-899),26,90)+290*S(w,31,24))
 su=clip(su,jaw,edge)
 # Select the unobstructed material at each landmark once in rest space.
 eyes=G(y,1535,24)
 cheek=S(w,27+17*eyes,51+6*eyes)*S(z,140,119)
 nose=S(w,3.5,8.8)*S(w,24,17)*S(y,1480,1486)*S(y,1520,1500)
 mouth=S(w,40,30)*S(y,1444,1453)*S(y,1485,1478)
 bias=maximum(nose,maximum(cheek,S(lateral-cap,-98,-17))*(1-mouth))
 bias=maximum(bias,S(z,102,81))
 # Exclude interior surfaces (oral cavity, skull, inner eye sockets) by
 # drawing the outside of the chart last in the bake's radial depth test.
 take=(z>35)&(y>1401)&(y<1605)&(radius<1050)
 f=faces[take[faces].all(1)]
 ids,idx=np.unique(f.ravel(),return_inverse=True)
 proj=V(U,Vv,u,v,su,sv,bias,z+.71*w)[ids]
 with (root/'cache/skin.bin').open('wb') as dump:
  np.array([len(ids),len(f)],'<u4').tofile(dump)
  proj.astype('<f4').tofile(dump)
  idx.astype('<u4').tofile(dump)
 return V(clip(U,2,2045)/2048,clip(Vv,2,1341)/1344),weight
