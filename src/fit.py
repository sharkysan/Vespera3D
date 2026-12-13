"""Common front surface for all three garments and the zipper rail.

Coordinates increase down the figure. The rib cage is elliptical in section.
The volume over it rises gradually from the collarbone, is fullest below its
midpoint and rounds in more quickly at the base. The centre bridge is tailored
to the stiffness of each garment.
"""
import numpy as np
from scipy.interpolate import CubicSpline

def smooth(x,lo,hi):
    t=np.clip((x-lo)/(hi-lo),0,1)
    return t*t*(3-2*t)

# Smooth tangency at both ends prevents a crease across the upper chest or ribs.
rib=CubicSpline([568,600,638,673,709,744,775,799,827,854],
                [60,70,84,93,97,99,101,104,104,99],bc_type='clamped')
volume=CubicSpline([590,624,652,680,706,725,740,754,768,780,791,802,814,834],
                   [0,2.8,8.6,18.9,32.8,42.8,47.2,46.9,40.9,30.1,15.9,6.4,1.7,0],bc_type='clamped')

def front_shape(x,y,width,back,front,style):
    u=np.abs(x)/width
    t=np.sqrt(np.maximum(0.,1-u*u))
    z=(front-back)*.5+(front+back)*.5*t
    weight=smooth(y,584,657)*smooth(y,853,810)
    z+=weight*(rib(np.clip(y,568,854))-front)*(.5+.5*t)
    # Upper chest blends into a wider, gently sloping section at the arm.
    # Compensate for the receding rib-cage surface under each cup. Without
    # this offset an apparently lateral lobe projects onto the sternum.
    across=np.sqrt(x*x+[8.,23.,13.][style]**2)
    centre=55.+8.*smooth(y,640,744)
    support=smooth(t,.05,.67)
    width_y=smooth(y,622,750)
    pole=63.-8.*smooth(y,753,810)
    offset=(across-centre)/pole
    arch=6.2*smooth(u,.48,.91)-2.4*smooth(u,.29,0)
    arch+=1.15*np.tanh(x/30.)
    mass=volume(np.clip(y+arch*width_y,590,834))
    lobe=np.exp(-offset*offset*1.24)
    contour=mass*lobe*support
    root=(front+back)*.5*(1.-t)
    z+=contour*[.88,.82,.857][style]
    z+=root*(mass/47.5)*smooth(t,.0,.67)*(.56+.15*lobe)
    # A tailored panel bridges the valley below the neckline. The jacket
    # has a firmer centre panel for its zipper than the two lighter tops.
    z+=mass*[.11,.245,.149][style]*np.exp(-(x/33)**2)*smooth(y,680,741)
    return z
