"""Loft tapered, twisting sections from a centre part along the crown and nape."""
import numpy as np
from scipy.interpolate import CubicSpline
from numpy import sin,cos,pi

def locks(mesh):
    rng=np.random.default_rng(473)
    def unit(a):
        return a/np.maximum(1e-8,np.linalg.norm(a,axis=-1,keepdims=True))
    def ramp(t,a,b):
        u=np.clip((t-a)/(b-a),0,1)
        return u*u*(3-2*u)
    for side in [-1,1]:
        for layer,count in [(0,17),(1,21),(2,24)]:
            for j in range(count):
                f=(j+rng.uniform(.08,.96))/count
                theta=.90+f*2.29
                phase=1.22*theta+rng.uniform(-.8,.8)+side*.17
                delay=rng.uniform(.9,1.13)
                # A wider arc at the back follows the shape of the skull.
                fine=layer==2
                n=5 if fine else 9
                t=np.linspace(0,1,45 if fine else 56)
                y0=289.4+8*np.cos(theta)**2+rng.uniform(-1.8,1.6)
                end=rng.uniform(577,646)-12*max(0,np.cos(theta)) + (7 if fine else 0)
                d=5*layer+rng.uniform(-3,3)
                k=np.array([0,.09,.19,.33,.51,.68,.84,1])
                # Each longitudinal section follows a different wave around its guide.
                A=theta+.089*sin(k*11+phase)*ramp(k,.15,.5)
                rx=np.array([3,51,82,99,107,113,111,93])+d
                rz=np.array([24,64,99,116,116,110,107,96])+d
                hs=np.array([y0,301,331,386,450,508,562,end])
                X=side*rx*sin(A)
                Z=rz*cos(A)-np.array([0,0,0,6,10,11,15,20])
                X[0]*=.23
                Z[0]=48*cos(theta)
                guide=CubicSpline(k,np.stack([X,hs,Z],1),bc_type='natural')(t)
                a=theta+.21*sin(t*11+phase)
                radial=np.stack([side*sin(a),t*0,cos(a)],1)
                along=np.stack([side*cos(a),t*0,-sin(a)],1)
                # Drift away from the mass of the hair, then curl towards the tips.
                amt=ramp(t,.22,.86)
                wave=sin(t*(21*delay)+phase)
                arc=sin(t*(16*delay)+phase+1.3)
                guide+=radial*((wave*(2+8*amt)+.45*arc+(2.8 if fine else 0))*ramp(t,.08,.43))[:,None]
                guide+=along*((arc*13+9*sin(5*t+theta*5))*amt)[:,None]
                guide[:,2]-=np.maximum(0,cos(theta))*ramp(t,.45,.70)*14
                # Follow the tangent to avoid the horizontal stretching of projected hair.
                tangent=unit(np.gradient(guide,axis=0))
                B=unit(np.cross(tangent,along))*-side
                H=unit(np.cross(B,tangent))*-side
                twist=(.51*sin(14*t+phase)+.18*wave)[:,None]
                wide=H*cos(twist)+B*sin(twist)
                deep=B*cos(twist)-H*sin(twist)
                taper=(.02+.98*ramp(t,0,.29))*(1-.998*ramp(t,.69,1)**1.6)
                width=[12.8,7.1,1.35][layer]*rng.uniform(.66,1.3)*taper
                depth=width*(.58+.16*sin(17*t+phase))
                u=np.linspace(0,2*pi,n+1)[None,:]
                pts=guide[:,None,:]+(width[:,None]*cos(u))[:,:,None]*wide[:,None,:]+(depth[:,None]*sin(u))[:,:,None]*deep[:,None,:]
                U=1244+rng.uniform(-52,52)+[15,9,2.3][layer]*cos(u)+4.0*sin(t[:,None]*7+phase)
                V=rng.uniform(337,370)+t[:,None]*188+1.1*sin(u)
                mesh(*np.moveaxis(pts,2,0),(U,V),mat=3,reverse=side>0,wrap=True)
