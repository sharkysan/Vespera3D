"""Shared torso loft and two tailored shells in the calibrated figure space.
The torso carries an opaque foundation. Clothing, trim and straps sit on top.
This file runs in the modelling environment provided by figure.py.
"""
# Y, half width, distance to back, distance to front, and rib-cage offset.
body_table=[
    [462,50,58,62,3],[491,46,56,57,1],[530,43.5,53,56,1],[553,44,53,55,0],
    [570,51,56,58,0],[580,82,62,62,0],[590,123,70,66,-2],
    [606,146,82,72,-2],[624,151,88,79,-2],[644,148,91,86,-1],
    [674,140,94,94,0],[707,130,93,98,0],[735,129,90,100,0],
    [756,127,87,102,0],[784,119,85,105,0],[802,113,84,105,0],
    [831,107,80,102,0],[858,104,77,99,0],[879,107,80,98,0],[899,115,86,101,0],
    [920,123,93,103,0]]
body_curves=[P(np.array(body_table)[:,0],col) for col in np.array(body_table).T[1:]]
def body_surface(a,y,style=-1):
    q=abs(sin(a));t=cos(a)
    w,b,f,c=[fn(y) for fn in body_curves]
    x=w*sin(a)
    z=(f-b)/2+(f+b)/2*t
    # Anatomy common to the fitted body and clothes. Adjust the support of
    # the neckline independently from the skin and cloth thickness.
    z=sel(t>0,front_shape(x,y,w,b,f,max(0,style)),z)+c
    X=abs(x)
    z+=sm(t,0,.66)*(
        2.5*g(X,17+.27*(593-y),5.7)*g(y,567,38)
        -3.6*g(x,0,11)*g(y,595,9)
        +2.6*g(y,605-11*(X/108)**1.2,5)*g(X,55,56)
        -1.8*g(y,615-10*(X/107)**1.1,7)*g(X,52,53)
        -2.4*g(x,0,13)*g(y,663,35)
        +2.0*g(X,39,23)*g(y,865,69)
        -1.3*g(X,62,8)*g(y,869,41)
        -4*g(x,-4,7)*g(y,929,8))
    z+=sm(-t,0,.66)*(6.3*g(x,0,12)*g(y,784,168)-3.4*g(X,65,33)*g(y,655,55))
    x,z=register_body(x,y,z)
    if style==-1:
        # The foundation sits inside the tighter jacket and the plated corsets.
        z-=sm(t,0,.64)*sm(y,639,714)*sm(y,833,773)*(3+4*g(X,64,45))
    else:
        # The shells close to the same waist ring as every lower garment.
        pad=[4.6,3.8,4.7][style]*(.59+.41*sm(y,920,890))
        x+=pad*sin(a)
        z+=pad*t
    bind=sm(y,904,920)
    x+=bind*(123*sin(a)-x)
    z+=bind*(5+98*t-z)
    if style>=0:
        x+=2.5*bind*sin(a)
        z+=2.5*bind*cos(a)
    return x,z

def core():
    global group
    group=15
    for rear in (False,True):
        u,v=grid(98,174)
        y=462+458*v
        a=pi*(u-.5+int(rear));t=abs(cos(a))
        x,z=body_surface(a,y)
        # Keep the rear and front charts on separate vertices at the side seam.
        if rear:
            px=1245-48*np.tanh(x/73)
            py=clip(y,657,740)
        else:
            bound=P([460,546,580,600,621,638,644,657,671,690,704,720,739,792,848,920],
                    [31,33,36,37,41,59,71,67,43,24,13,5,4,6,80,104])(y)
            sx=bound*np.tanh(x/mx(1,bound)*1.18)
            px=289+sx
            py=mn(clip(y,570,713),716-64*sm(abs(sx),4,69)**.66)
            py=mn(py,679+34*sm(t,.42,.85))
            # Preserve continuous skin beneath the neckline in profile.
            py=mn(py,711-35*sm(abs(x),12,72))
        neck=sm(y,593,549)
        # Blend into a continuous skin chart over the shoulder and under the arm.
        side=sm(t,.87,.49)*sm(y,545,595)*sm(y,730,705)
        tx=2560+206+clip(x*.4,-14,14)
        ty=1448+clip(380+(y-531)*.58,378,436)
        tx=sel(y>594,2560+91+5*(1-t)+2*sin(a),tx)
        ty=sel(y>594,1448+clip(456+(y-615)*.56,446,550),ty)
        if rear:side*=.65
        px=sel(y>804,1245-x*.918 if rear else 289+x*.966,px)
        if rear:px+=sm(y,895,920)*(1245-48*np.tanh(x/73)-px)
        py=sel(y>804,clip(y,835,920),py)
        # Opaque foundation cut to stay below all three necklines.
        foundation=sm(y,762 if rear else 731,767 if rear else 737)*sm(y,811,803)
        mix=mx(neck,mx(side*sm(y,594,608),foundation))
        tx=sel(y>758 if rear else y>727,276+sin(a)*7,tx)
        ty=sel(y>758 if rear else y>727,553+cos(a)*3,ty)
        # At the waist, interpolate the light on the flanks between the two views.
        tx=sel(y>818,1245-x*.83,tx)
        ty=sel(y>818,clip(y,843,920),ty)
        if not rear:mix+=sm(t,.44,0)*sm(y,824,850)
        # Feather the flank chart instead of projecting the arm onto the rib cage.
        fade=sm(y,817,841)*sm(t,.86,.28)
        tx=sel(y>827,1487+242*u,tx)
        ty=sel(y>827,2097+242*v,ty)
        mix=sel(y>827,fade,mix)
        if not rear:
            # Keep the embossed lower edge clear of the exposed waist.
            py=sel(y>810,mx(py,845-16*t),py)
            px=sel(y>810,289+96*np.tanh(x/106),px)
        mix=sel(y>817,sm(t,.84,.36),mix)
        tx=sel(y>817,1487+242*u,tx)
        ty=sel(y>817,2097+242*v,ty)
        mesh(x,y,z,(px,py),(tx,ty),mix,mat=0)

# Each neckline follows the pattern in its own texture. At the sides the
# front and back meet under the arm, instead of at the shoulder.
def cut_pattern(a,style):
    t=cos(a);s=sin(a);q=abs(s)
    if style==0:
        tip=P([0,.08,.18,.29,.45,.61,.72,.78,.84,.91,.965,1],
              [726,723,711,693,676,666,659,657,660,681,713,740])(q)
        rear=759+6*(1-q*q)-19*q**10
        base=812+10*g(q,.58,.17)+5*q**4
        bottom=sel(t>=0,base,812+6*q**2)
    else:
        tip=P([0,.11,.26,.44,.65,.81,.875,.93,.976,1],
              [714,711,704,687,673,667,667,677,704,730])(q)
        rear=742-12*q**3
        bottom=0*q+923
    top=sel(t>=0,tip,rear)
    return top,bottom

def panel_uv(a,y,v,style):
    t=cos(a);s=sin(a);q=abs(s)
    # Bespoke front and back charts. Keep the silhouette on the final column
    # of the material, clear of the arms in the photographic references.
    if style==0:
        width=P([649,667,692,714,743,762,783,805,825],[116,112,120,123,124,121,115,111,111])(y)
        fx=289.7+s*width
        bx=1245-s*112
        src_front=P([0,.08,.18,.29,.45,.61,.72,.78,.84,.91,.965,1],
                    [728,724,712,695,678,668,661,657,660,677,703,718])(q)
        src_back=764-10*q*q
        sy=sel(t>=0,src_front,src_back)*(1-v)+v*sel(t>=0,810+10*g(q,.58,.17),804+5*q**2)
        return sel(t>=0,fx,bx),sy
    src_front=P([0,.12,.25,.43,.59,.73,.86,.93,.98,1],
                [509,507,501,491,483,479,479,485,503,514])(q)
    sy=sel(t>=0,src_front,527-7*q*q)*(1-v)+v*646
    width=87-17*sm(y,742,858)+11*sm(y,862,921)
    return 2560+sel(t>=0,206+s*width,878-s*width*.956),1448+sy

def bodice(style):
    global group
    group=4+style
    sun=style==2
    # Split the UV charts at the underarm, sharing the exact same seam.
    for rear in (False,True):
        u,v=grid(104,78 if sun else 62)
        a=pi*(u-.5+int(rear))
        top,bottom=cut_pattern(a,style)
        y=top*(1-v)+bottom*v
        x,z=body_surface(a,y,style)
        t=cos(a)
        # A raised rolled edge and inset line below the rim.
        trim=1.85*g(y,top+3,3)-.94*g(y,top+11,2.6)
        if not sun:trim+=.96*g(y,bottom-3,2.7)
        else:trim+=.85*cos(16*a)*sm(y,768,842)*sm(y,916,886)
        x+=trim*sin(a);z+=trim*t
        uv=panel_uv(a,y,v,style)
        if rear:uv=panel_uv(pi*(.5001+u*.9998),y,v,style)
        if rear:
            mesh(x,y,z,uv,mat=1)
        else:
            q=abs(sin(a))
            if sun:
                # A side insert of gold brocade follows the curved outer gore.
                px=P([0,.4,.67,.80,.91,.96,1],[622,622,617,605,587,575,566])(q)
                py=P([0,.4,.67,.80,.91,.96,1],[505,501,488,483,486,499,519])(q)
                px-=sm(y,765,847)*(5+15*sm(q,.75,1))
                panel=(2560+px,1448+py*(1-v)+v*645)
                k=sm(q,.69,.955)
            else:
                # Profile chart for the embossed leather under the arm.
                px=P([0,.32,.56,.69,.78,.85,.915,.96,.985,1],[778,758,713,684,648,625,603,582,564,547])(q)
                py=P([0,.32,.56,.69,.78,.85,.915,.96,.985,1],[977,929,889,867,848,859,906,952,975,997])(q)
                sy=py*(1-v)+v*(1170-10*sm(q,.65,1))
                edge=P([820,857,901,958,1007,1054,1100,1146,1180],[652,686,731,777,791,781,754,733,729])(sy)
                sx=mn(px+sm(q,1,.68)*(41*sin(v*pi)+10)-9*v,edge-4)
                panel=(1536+sx,sy)
                k=sm(q,.54,.93)
            mesh(x,y,z,uv,panel,k,mat=1)
        for i in ([0] if sun else [0,-1]):
            # Turn the lining inwards at hem and neckline for a closed edge.
            U,V=grid(104,4)
            X=x[i,:];Y=y[i,:];Z=z[i,:]
            mesh(X-7*V*sin(a[i,:]),Y+(.88 if i==0 else -.9)*V,Z-(7+8*sm(t[i,:],0,1))*V*t[i,:],
                (uv[0][i,:],uv[1][i,:]+(2 if i==0 else -2)*V),mat=1,reverse=i!=0)
        if not rear:
            # An edgeband follows the cut from one side of the torso to the other.
            lip=np.stack([x[0]+1.1*sin(a[0]),y[0]+1.3,z[0]+1.45*t[0],1.55+0*u[0]],1)
            tubeColor(lip[::2],'gold' if sun else 'metal',n=7,m=118)
    for s in (-1,1):
        # Follow the clavicle over the top of the shoulder to the back strap.
        u,v=grid(10,68)
        aa=P([0,.15,.30,.43,.52,.66,.78,1],[.865,.78,.73,.94,1.50,2.35,2.50,2.54])(v)
        yy=P([0,.15,.30,.43,.52,.66,.78,1],[666,639,612,594,586,599,641,751 if sun else 770])(v)
        a=s*(aa+.094*(2*u-1))
        x,z=body_surface(a,yy,style)
        rr=2*sin(pi*u)+4*g(abs(u-.5),.43,.066)
        mesh(x+rr*sin(a),yy-3*g(v,.52,.11),z+rr*cos(a),
             ((2560+sel(v>.5,800+8*u,122+10*u),1448+sel(v>.5,409+103*(v-.5)*2,clip(476-82*v,428,473))) if sun else (sel(v>.5,1159+9*u,181+17*u),sel(v>.5,745+14*u,clip(650-98*v,610,650)))),mat=1,reverse=s>0)
        for i in (6,12,61,65):
            dome(x[i,5],yy[i,5],z[i,5]+(3.2 if i<35 else -3.2),2.25,2.25,2.25,(2764,1974) if sun else (232,1015))
        # Ridged, rolled strap edges with an inset brass fastening.
        for j in (0,-1):
            path=np.stack([x[:,j]+1.8*sin(a[:,j]),yy[:,j]-3*g(v[:,j],.52,.11),z[:,j]+1.8*cos(a[:,j]),.98+0*u[:,j]],1)
            tubeColor(path,'metal' if not sun else 'gold',n=5,m=52)
        for k in [12]:
            p=np.array([[x[k,i],yy[k,i],z[k,i]+4.2,1.65] for i in (0,5,10)])
            tubeColor(p,'gold',n=7,m=8)
        if not sun:
            # Small rivets follow the curved top rather than a flat front.
            for b in (.155,.34,.53,.754,.913):
                a=np.arcsin(b)*s
                top,_=cut_pattern(a,style)
                x,z=body_surface(a,top+5,style)
                dome(x+1.4*sin(a),top+5,z+2.4*cos(a),1.95,1.95,2.1,(232,1015))
