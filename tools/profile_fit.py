"""Refit the sagittal profile in the same millimetre frame as the eye and mouth landmarks."""
from geometry import *

# Measured envelope of the frontal fit and the corresponding side reference.
# Each row is (height, original depth, desired depth). Keep a separate
# landmark for each of the two lip peaks and the closed lip seam.
contour=[
 (1402,89,89),(1424,118,113),(1428,126.7,122.2),(1431,133.9,130.1),
 (1436,138.6,133.9),(1441,140.2,134.6),(1446,138.8,133.7),(1449,139.9,134.9),
 (1451,142.7,137.8),(1454,144.2,140.1),(1458,145.6,141.0),
 (1462,144.4,140.3),(1464,142.6,138.4),(1466,145.8,142.1),
 (1470,146.9,143.9),(1473,145.8,143.4),(1477,141.9,141.1),
 (1480,142.2,140.9),(1483,145.7,143.1),(1485,149.0,149.4),
 (1488,152.2,153.9),(1494,155.3,156.7),(1499,153.5,155.3),
 (1505,149.5,151.2),(1510,145.9,147.5),(1517,142,143.1),
 (1523,140.3,139.6),(1529,139.0,136.5),(1535,137.0,135.7),
 (1540,137.0,136.4),(1548,138.9,138.0),(1556,140.5,138.4),
 (1564,140.5,137.2),(1579,138.7,135.8),(1595,134,133),(1616,117,117)]
def reshape(X,Y,Z):
 w=abs(X)
 height,old,target=np.array(contour,float).T
 dz=curve(Y,list(zip(height,target-old)))
 # Blend to the sides over the underlying bone, localising fine detail
 # around the tip and lips. The globes and lashes pass through this same map.
 spread=curve(Y,[(1405,49),(1443,45),(1466,38),(1480,26),(1495,14),(1525,15),(1557,54),(1624,57)])
 dz*=G(w,0,spread)
 # The orbit sits behind the brow and below its ridge. Draw the mouth
 # corners back along the dental arch into the cheek.
 dz-=G(w,33,20)*G(Y,1534,14)*4.4
 dz-=G(w,47,26)*G(Y,1514,27)*2.1
 dz-=G(w,26,14)*G(Y,1468,18)*8.95+G(w,24,16)*G(Y,1451,17)*2.35
 # Taper the cheek into the alar crease and preserve a soft smile line.
 dz-=G(w,27,16)*G(Y,1491,16)*5.55
 dz-=G(w,37,19)*G(Y,1470,18)*3.8
 dz-=5.3*G(w,41,16)*G(Y,1491,22)
 dz-=3.2*G(w,43,17)*G(Y,1469,16)
 dz+=1.6*G(w,24,11)*G(Y,1467,13)
 dz-=G(w,10,13)*G(Y,1490,7)*.34
 dz-=G(w,0,8)*G(Y,1495,6)*1.84
 dz+=G(w,0,9)*G(Y,1490,4)*.69
 dz+=G(w,0,17)*(1.47*G(Y,1453,4.2)-.63*G(Y,1461,4.1)-1.1*G(Y,1470,4.2))
 dz+=G(w,1,23)*(2.12*G(Y,1441,7)-1.63*G(Y,1430,6))
 dz-=G(w,24,9)*G(Y,1469,12)*1.1
 dz-=G(w,14.2,4.6)*G(Y,1493,9)*3.65
 dz+=G(w,6,5)*G(Y,1496,7)*.6
 dz-=G(w,9,12)*G(Y,1475,3.2)*1.25
 dz+=G(w,33,21)*G(Y,1509,14)*.6
 Z=Z+S(Z,55,117)*S(Y,1395,1424)*S(Y,1628,1600)*dz
 # Recover the sloping line of the mandible and the hollow under the chin.
 # The displacement goes to zero before it can move the lip or eye contours.
 Y=Y+S(Y,1380,1420)*S(Y,1460,1428)*S(Z,28,66)*S(Z,124,56)*15.8
 Y-=S(Z,91,113)*G(Y,1429,13)*G(w,0,20)*2.2
 Y+=S(Z,127,154)*G(Y,1493,9)*1.15
 Y-=S(Z,99,124)*G(Y,1468,8)*G(w,24,11)*1.25
 Y+=S(Z,99,122)*G(Y,1444,9)*G(w,3,25)*1.5
 Z=Z-11.2*G(Y,1429,29)*S(Z,32,71)*S(Z,122,77)
 return X,Y,Z
