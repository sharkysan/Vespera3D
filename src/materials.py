"""Generate the studio swatches and height-derived normal maps. Coordinates
of these 256 px tiles are stable in the atlas. All detail is deterministic."""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image
root=Path(__file__).resolve().parent/'viewer'
def make():
    rng=np.random.default_rng(13073)
    y,x=np.mgrid[0:256,0:256]
    def band(scale):
        a=gaussian_filter(rng.normal(size=x.shape),scale,mode='wrap')
        return a/np.std(a)
    def normals(h):
        a=np.stack([np.roll(h,1,1)-np.roll(h,-1,1),np.roll(h,-1,0)-np.roll(h,1,0),np.ones_like(h)],axis=-1)
        return np.uint8(np.clip(128+127*a/np.linalg.norm(a,axis=-1,keepdims=True),0,255))
    color=np.zeros((1024,1024,3),dtype=np.uint8)
    map=np.zeros_like(color)
    for k,base in enumerate([(222,170,144),(37,31,36),(198,141,82),(85,56,72),
                            (65,43,63),(103,62,79),(137,90,64),(92,75,69),
                            (38,34,41),(78,47,57),(22,19,26),(199,169,127),
                            (189,133,107),(215,156,132),(176,111,81),(92,24,44)]):
        a,b=256*(k%4),256*(k//4)
        field=band(19);p=band(3.3);f=band(.55);grain=band(1.2)
        if k in (0,12,13):
            pores=np.clip(-f-1.8,0,1)
            tone=2.8*field+1.4*p+2*f-5*pores;h=.019*grain-.07*pores+.018*p
        elif k in (2,6,7,11,14):
            scratches=np.sin(.3*x+2*band(24)+y*1.1)
            tone=7.6*field+4*p+5.4*f+4.4*scratches;h=.035*f+.027*scratches
        else:
            veins=np.exp(-12*grain**2)
            tone=5*field+2.5*p+3.2*f-7*veins;h=.07*grain+.1*p-.105*veins
        tile=np.array(base)+tone[...,None]
        if k in (3,4,5):
            # A darkened rim, faint burnished spine and copper wear on each lamella.
            u=np.minimum(x,255-x);v=np.minimum(y,255-y)
            tile+=np.exp(-((x-128)/18.)**2)[...,None]*[12,10,12]
            tile+=np.exp(-((np.minimum(u,v)-12)/4.)**2)[...,None]*[52,37,20]
            tile-=np.exp(-((np.minimum(u,v))/8.)**2)[...,None]*[28,25,20]
        color[b:b+256,a:a+256]=np.clip(tile,0,255)
        map[b:b+256,a:a+256]=normals(h)
    Image.fromarray(color).save(root/'brocade.jpg',quality=94,subsampling=0)
    Image.fromarray(map).save(root/'micro.png',optimize=True)
    return color,map
if __name__=='__main__':make()
