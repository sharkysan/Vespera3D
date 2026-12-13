"""Measure a common facial coordinate frame for the skin and both eyeballs."""
from scipy.interpolate import RBFInterpolator
from geometry import *
# Reference landmarks in pixels. Use one millimetre scale for the
# entire central portrait, including both corneas. Account for the slight
# lateral drift from the bridge down to the chin in the source.
scale=7.55
def axis(y):
 return 641+curve(1534-y,[(-155,-9),(-40,-6),(0,0),(48,13),(70,17),(116,21),(210,22)])
def texel(x,y):
 return axis(y)+x*scale,425+scale*(1534-y)+.035*x
# Rest sculpt -> fitted points. Each half uses the averaged contour of the two
# sides. Preserve a smooth midline with mirror constraints on the spline.
def landmark_map():
 pts=[]
 def put(u,v,x,y):
  pts.append([u,v,x-u,y-v])
  if u:pts.append([-u,v,-x+u,y-v])
 # Landmarks from the portrait. Track upper/lower lids rather than expanding the eye socket.
 for x,high,low,X,upper,lower in [
    (21.91,1533.27,None,15.2,457,None),
    (23,1535.4,1531.32,17,444,456),
    (25,1537.05,1530.7,20.4,425,454),
    (28,1538.81,1530.05,24.55,405,457),
    (31,1539.64,1529.69,28.5,394,459),
    (34,1539.79,1529.46,32.3,393,459),
    (37,1539.23,1529.48,35.9,396,456),
    (40,1538.21,1529.88,39.25,402,449),
    (43,1536.5,1530.8,42.6,414,436),
    (44.82,1533.6,None,45.5,424,None)]:
  put(x,high,X,1534+(425-upper)/scale)
  if low:put(x,low,X,1534+(425-lower)/scale)
 # Nose bridge, alar creases, nasal base.
 for x,y,X,Y in [(0,1534,0,1534),(11,1533,9,1533),(0,1522,0,1520),
    (0,1503,0,1492.5),(7,1503,7,1493),(14.7,1502,15.9,1492.3),
    (10,1497,9.2,1487.9),(0,1492.6,0,1483.1),(16,1495,16,1486),
    (23,1501,23,1495),(32,1505,33.5,1501),(47,1511,47.5,1509)]:
  put(x,y,X,Y)
 # Lip seam from the centre to the commissures. Fit the upper and lower
 # vermilion borders separately to avoid a sharp fold at the corners.
 for x,y,X,v in [(0,1467,0,951),(6,1467,6.8,948),(12,1466.9,13.6,944),
     (18,1466.1,20.4,937),(22,1465,24.9,926),(24,1465,27.3,917),
     (0,1476,0,893),(6,1476.7,7.2,880),(12,1475,13.9,886),
     (18,1472.5,20.5,902),(0,1456.6,0,1049),(8,1457.6,9.4,1038),
     (16,1459.2,18.6,991),(20,1460.9,23.1,953)]:
  put(x,y,X,1534+(425-v)/scale)
 for y,val in [(1418.5,1425.0),(1438,1440.5),(1491,1481.1),(1555,1555),(1585,1587),(1614,1614)]:
  put(0,y,0,val)
 for x,y,X,Y in [(20,1426,19,1430),(35,1430,33,1434),(37,1447,37.7,1449),
     (40,1462,41,1463),(40,1481,42,1479),(56,1485,57,1484),
     (54,1534,55.2,1534),(24,1553,24,1553),(54,1562,54,1562),
     (41,1583,41,1583),(63,1510,65,1510)]:
  put(x,y,X,Y)
 for y in range(1390,1630,30):put(80,y,80,y)
 for x in [0,35,60]:
  put(x,1392,x,1392)
  put(x,1630,x,1630)
 p=np.array(pts)
 return RBFInterpolator(p[:,:2],p[:,2:],smoothing=1.15,kernel='thin_plate_spline')
spline=landmark_map()
def fit(x,y,z):
 w=S(y,1380,1420)*S(y,1640,1610)*S(z,24,103)*S(abs(x),90,67)
 idx=w>.0001
 delta=np.zeros((len(x),2))
 delta[idx]=spline(V(x[idx],y[idx]))*w[idx,None]
 return delta.T
