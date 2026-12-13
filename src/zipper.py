"""Two fitted leather panels, raised metal tracks and a travelling pull.
The panel morph targets occupy the second UV pair when the rig tag is 2.
The tag 3 slider uses the centre depth table generated from the same torso.
"""
def zipper(widths,rows,uv):
    def surface(X,y):
        return body_surface(np.arcsin(clip(X/(body_curves[0](y)+3.8),-1,1)),y,1)[1]
    for s in (-1,1):
        def panel(U,Y,D,tx,ty,mat):
            w=body_curves[0](Y)+3.8
            gap=P([530,545,572,599,626,652,680,697,711,731,769],
                  [37,35,34,43,46,37,23,12,0,0,0])(Y)
            X=U*w
            x1=X+gap*(1-U/.96)**1.1*.96
            height=(3.15+3.75*sm(Y,596,572))*sm(U,.961,.755)*sm(Y,769,738)
            z=surface(X,Y)+height+D
            opened=surface(x1,Y)+height+D+5.5*g(Y,542,42)*sm(U,.74,0)
            # The side of the collar rolls outwards as the slider descends.
            mesh(s*X,Y,z,uv(tx,ty),(s*x1,opened),mat=mat,wing=2,reverse=s<0)
        u,v=grid(45,97)
        y=535+234*v
        sy,sw=interpolate(rows,y)
        u*=.96
        tx=204.64+s*mx(3.2+2*sm(y,410+199,575),u*sw)
        ty=mx(376,sy)
        panel(u,y,1.55*g(y,538,2)+1.6*g(y,573,4),tx,ty,1)
        # Silver tapes and interlocking ridges, one strip per side
        u,v=grid(9,211)
        y=535+236*v
        w=body_curves[0](y)+3.8
        d=6.55*u
        depth=(1.4+1.53*g(d,1.6,1.6)+.47*cos(y*2.72)*g(d,1.9,1.3))*sm(y,771,765)
        panel(d/w,y,depth,204.73+s*.718*d,403+(y-535)*.68,2)
    # Catch and articulated tab at the centreline
    u,v=grid(22,16)
    y=537+12*v; x=6.7*(u*2-1)
    zz=surface(0,y)+10+3.6*sin(u*pi)+1.65*sin(v*pi)
    mesh(x,y,zz,uv(200+9*u,378+7*v),mat=2,wing=3)
    u,v=grid(23,42); y=540+32*v
    x=(2*u-1)*(4.4+3.1*v**2)
    zz=surface(0,y)+12.5+3.8*sin(u*pi)+4*v
    mesh(x,y,zz,uv(204.65+.57*x,380+21*v),mat=2,wing=3)
    # Sample one centre guide down the seam for the moving pull.
    y=np.arange(533.,751.)
    from fit import volume
    heights=volume(np.clip(np.arange(590,850),590,834)).round(4).tolist()
    (root/'rig.json').write_text(__import__('json').dumps(dict(volume=heights,zipDepth=surface(0,y).round(3).tolist()),separators=(',',':')))
