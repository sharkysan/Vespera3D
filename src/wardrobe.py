"""Alternate fitted costumes. The shared face, eye geometry and hair stay in place."""
def outfit(sun):
    global group
    kit=2+int(sun)
    group=kit
    atlas_y=1448*int(sun)
    cf=206 if sun else 204
    cb=878 if sun else 883
    def uv(x,y):return 2560+x,atlas_y+y
    def stud(x,y,z,r,spot):
        dome(x,y,z,r,r,r,uv(*spot),mat=2)
    # Head ornaments
    if not sun:
        for s in (-1,1):
            # Rimmed, triangular ears with a shallow concave front
            u,v=grid(26,19)
            t=(2*u-1)
            w=43*(1-v)**.74+.6
            xx=55+30*v+w*t
            yy=325-66*v+17*(1-v)*t
            zz=31+10*(t**2)+17*(1-v)-24*v
            ex=59+27*v+t*w*.76
            ey=224-36*v-7*(1-v)*t
            mesh(s*xx,yy,zz,uv(202+s*.64*ex,ey+4),mat=1,reverse=s>0)
            mesh(s*xx,yy,zz-21*(1-t*t)*(1-v),uv(203+s*.64*ex,ey+4),mat=1,reverse=s<0)
            path=[[s*22,316,51,5],[s*43,290,42,5],[s*69,267,31,4],[s*84,261,22,4],[s*89,283,30,5],[s*93,308,44,6],[s*94,337,49,6]]
            tube(path,12,42,lambda u,v,x,y,z,V:uv(151+3*sin(2*pi*u),205+3*cos(v*19)),1)
            # Lace mask. Its two open eye apertures are cut around the actual eyelids.
            u,v=grid(84,13);a=2*pi*u
            ix=32.0+20*cos(a)
            iy=421+10.6*sin(a)-1.9*cos(a)
            ox=mx(0,33+35.5*cos(a)+7*g(sin(a),-.58,.25)*mx(0,cos(a)))
            oy=420+25*sin(a)-5*cos(a)-7*g(cos(a),.8,.23)*sm(sin(a),0,-.6)
            x=clip((ix+(ox-ix)*v),0,65.7)
            y=iy+(oy-iy)*v+1.1*sin(18*a)*v*v
            z=faceDepth(x,y)+3.6+2.4*v-0.5*cos(22*a)*v
            mx0=203+s*(.67*x)
            my=290+(y-421)*.69
            mesh(s*x,y,z,uv(mx0,my),mat=1,reverse=s>0,wrap=True)
            for i in range(15):
                k=round(84*i/15)
                stud(s*x[10,k],y[10,k],z[10,k],1.16,(192,280))
        u,v=grid(12,12)
        x=(u-.5)*16;y=397+36*v
        z=faceDepth(x,y)+6
        mesh(x,y,z,uv(203+.66*x,290+.64*(y-421)),mat=1)
        stud(0,398,118,4.9,(202,281))
    else:
        # Gold diadem follows the brow. The ruby is a separate inset.
        u,v=grid(72,12);a=pi*(u-.5)
        x=83*sin(a);z=3+104.5*cos(a)+3*v;y=359+11*v+3*cos(a)
        mesh(x,y,z,uv(207+clip(x*.69,-31,31),258+6*v),mat=2)
        for j in (-1,1):
            tube([[0,358,108,2],[j*6,364,111,2],[0,370,113,2]],8,14,lambda u,v,x,y,z,V:uv(201+u,260+v),2)
        dome(0,375,111,5.6,8.5,4.2,uv(206,273),mat=2,n=15,m=12)
        stud(0,368,113,2.7,(210,261))
    group=kit+3
    # Joined neck, shoulders, tailored torso and waist.
    u,v=grid(152,194);a=u*2*pi;t=cos(a);sa=sin(a)
    y=466+((1010 if sun else 1145)-466)*v
    widths=[[466,51,60,65,0],[511,46,54,59,0],[536,45,53,58,0],
       [545,47,56,61,0],[565,50,59,62,0],[579,65,65,64,0],
       [596,135,80,69,0],[612,164,86,76,1],[640,160,95,88,10],[679,140,97,99,25],
       [707,132,95,100,39],[736,130,93,102,47],[757,127,90,104,40],
       [784,121,88,108,18],[801,117,85,108,5],[821,111,83,106,1],
       [858,105,76,99,0],[881,108,79,99,0],[919,123,93,104,0],
       [942,136,102,109,0],[951,141,110,113,0],[983,149,122,105,0],
       [994,145,124,100,0],[1020,148,132,97,0],[1060,142,137,90,0],
       [1094,105,128,79,0],[1120,61,116,65,0],[1141,24,68,31,0],[1145,3,44,8,0]]
    w,b,f,r=interpolate(widths,y)
    x=w*sa
    z=(f-b)*.5+(f+b)*.5*t
    z=sel(t>0,front_shape(x,y,w,b,f,2 if sun else 1),z)
    z+=.9*cos(6*a)*g(y,858,110)
    z-=sm(-t,0,.63)*(8*g(abs(x),67,36)*g(y,1084,64)-12*g(x,0,9)*g(y,1103,53))
    if sun:
        rows=[[466,374,25],[525,379,25],[564,390,25],[586,407,65],[611,425,106],[644,453,102],[660,471,92],[683,483,87],[715,504,87],[743,524,87],[770,545,84],[802,568,76],[844,595,70],[870,610,68],[939,658,90],[982,691,97],[1010,710,91]]
    else:
        rows=[[466,360,23],[524,367,25],[537,374,29],[577,396,36],[594,404,68],[613,415,110],[648,441,99],[682,461,89],[719,487,87],[755,515,86],[786,535,83],[820,555,76],[869,593,70],[912,625,80],[941,648,88],[970,671,90],[993,685,88],[1060,733,99],[1114,770,76],[1145,789,4]]
    iy,iw=interpolate(rows,y)
    fx=cf+sa*iw
    bx=cb-sa*iw*.976
    # Side seams use the corresponding profile panels on the outside curves.
    px=sel(sun,537,534)+z*.655
    px=sel(y<590,clip(px,525,549),clip(px,sel(sun,549,546),sel(sun,614,613)))
    px=sel(y>972,clip(px,465,565),px)
    knee=sm(y,602,674)*sm(y,1005,968)
    k=sm(abs(sa),.70,.98)
    # Each material chart is continuous at the edge of the visible frontal arc.
    ring(y,x,z)
    # Lower pieces retain the common waist ring. The stand-alone corset
    # and the jacket are tailored to the same torso used under the armour.
    start=np.argmin(abs(y[:,0]-920))
    group=kit+6
    mesh(x[start:],y[start:],z[start:],uv(sel(t>=0,fx,bx)[start:],iy[start:]),
         uv(px[start:],iy[start:]),(k*knee)[start:],mat=1,wrap=True)
    group=kit+3
    if sun:
        bodice(2)
    else:
        # The back and flanks join the two moving fronts at a princess seam.
        # A static lower panel rises behind the slider's lowest position.
        for j in range(2):
            u,v=grid(146 if not j else 64,110 if not j else 53)
            a=(1.12+u*(2*pi-2.24)) if not j else (2*u-1)*1.12
            y=(535+388*v) if not j else (728+195*v)
            x,z=body_surface(a,y,1)
            sy,sw=interpolate(rows,y)
            k=sm(abs(sin(a)),.81,.995)*sm(y,602,674)*sm(y,939,878)
            ax=sel(cos(a)>0,cf+sin(a)*sw,cb-sin(a)*sw*.976)
            mesh(x,y,z,uv(ax,sy),uv(clip(534+z*.655,546,613),sy),k,mat=1)
    # Gold relief fittings and the pleated hem.
    if sun:
        u,v=grid(42,34)
        a=2*pi*u;ra=35*v
        x=ra*sin(a);y=739+ra*cos(a)
        z=body_surface(np.arcsin(x/(body_curves[0](y)+4.7)),y,2)[1]+2.2+8.2*sqrt(1-.99*v**2)+2*v**3*cos(16*a)
        mesh(x,y,z,uv(206+.698*x,523+.698*(y-739)),mat=2,reverse=True,wrap=True)
        group=kit+6
        for r0,depth in [(27,112),(18,122)]:
            u,v=grid(40,17);a=2*pi*u
            mesh(r0*v*sin(a),976+r0*1.18*v*cos(a),depth+10*sqrt(1-.999*v*v),uv(207+.68*r0*v*sin(a),698+.76*r0*v*cos(a)),mat=2,reverse=True,wrap=True)
        # Individual skirt tassets surround the full hip.
        for j in range(22):
            panelStart=len(parts)
            u,v=grid(12,21);a=j*2*pi/22;local=(u-.5)*2
            theta=a+local*(pi/22)*1.045
            end=1156+29*abs(cos(a))**3-13*abs(local)
            y=960+(end-960)*v
            x=(143+43*sin(v*1.45))*sin(theta)
            z=(122+42*sin(v*1.43)+2*cos(local*pi))*cos(theta)-7
            # Each slat uses a single brocade panel without projecting across the thighs.
            sx=207+(10.1+5.7*v)*local
            sy=709+(133-9*abs(local))*v
            mesh(x,y,z,uv(sx,sy),mat=1)
            if j%2==0:stud(x[-4,6],y[-4,6],z[-4,6],3.3,(207,822))
            bind_parts(panelStart,"skirt"+str(j))
        u,v=grid(80,9);a=2*pi*u
        mesh((132+11*v)*sin(a),928+57*v+29*cos(a)**12,(116+8*v)*cos(a)-2,
            uv(cf+92*sin(a),657+38*v+26*cos(a)**12),mat=1,wrap=True)
    else:
        zipper(widths,rows,uv)
        group=kit+6
        dome(0,967,114,20,19,5,uv(205,671),mat=1,n=20,m=10)
    # Arms, bracers, gloves and legs
    def sleeve(rows,side,kind,n,m,finish):
        u,v=grid(n,m);a=u*2*pi;co=cos(a);si=sin(a)
        y=rows[0][0]+v*(rows[-1][0]-rows[0][0])
        center,r,cz,d,iy,cx,rx,s0,s1=interpolate(rows,y)
        x=side*(center+r*si);z=cz+d*co
        fx=cf+side*(cx+rx*si)
        bx=cb-side*(cx+rx*si)
        sx=.5*(s0+s1)+.46*co*(s1-s0)
        # The near hand occludes the upper thigh in the side photograph.
        if kind=='thigh':
            sx=cf+side*(cx+rx*.74*si)
        if kind=='boot' and sun:
            iy=mx(iy,1060-23*sm(co,0,.82))
        if kind in ('thigh','arm','boot'):
            x,z=register_limb(x,y,z,center,cz,side,kind=='arm')
        if kind=='arm' and sun:
            fx=mx(51,mn(361,fx))
            iy=mn(iy,752)+sm(y,1064,1098)*4
            sx=mn(sx,554)
            fx=sel(y>1063,cf+side*(144+9*si),fx)
        k=sm(abs(si),.52,.96)
        if kind=="thigh":ring(y,x,z,side)
        mesh(x,y,z,uv(sel(co>=0,fx,bx),iy),uv(sx,iy),k,mat=finish,reverse=side<0,wrap=True)
    for s in (-1,1):
        group=kit+3
        arm=[
         [594,145,5,-28,8,415,96,3,496,512],
         [605,151,30,-32,33,422,108,17,487,529],
         [624,157,40,-33,48,436,114,23,479,537],
         [656,160,46,-35,53,460,117,26,473,542],
         [705,162,43,-35,50,495,119,25,472,542],
         [775,165,36,-35,44,546,119,22,481,539],
         [844,171,36,-36,38,596,122,21,489,531],
         [876,177,37,-36,41,619,126,22,490,532],
         [921,187,38,-24,46,648,135,24,496,545],
         [946,191,42,-15,50,667,139,23,501,547],
         [964,194,40,-9,48,680,140,22,504,550],
         [1010,201,33,6,42,716,144,18,516,558],
         [1078,207,26,18,31,760,146,14,531,564],
         [1090,208,30,20,35,770,146,14,534,563],
         [1102,208,23,24,28,780,146,13,534,562]]
        if not sun:
            for row in arm:
                row[5]=float(np.interp(row[0],[594,624,700,850,940,1080,1102],[405,431,486,596,657,768,785]))
                row[7]=min(row[7],21)
                row[6]=float(np.interp(row[0],[594,648,780,853,955,1080],[99,117,121,124,136,146]))
        startArm=len(parts)
        sleeve(arm,s,'arm',32,76,0 if sun else 1)
        hand(s,2 if sun else 1)
        bind_parts(startArm,"arm")
        # Waist to ankle with a natural transition from quadriceps to knee and calf.
        leg=[
          [995,85,42,-6,76,696,58,30,485,609],[1026,84,70,-13,100,718,60,42,468,602],[1084,84,81,-14,111,752,60,51,455,596],
          [1120,84,82,-12,110,774,61,51,449,598],[1144,86,80,-9,103,792,61,50,449,598],
          [1181,87,74,0,96,820,63,45,462,600],[1210,88,71,5,94,840,62,42,479,595],
          [1260,91,67,10,87,875,63,38,483,590],[1314,93,61,13,78,911,62,36,487,586],
          [1360,94,55,14,72,945,63,32,492,576],[1390,95,54,12,66,970,64,31,497,571],
          [1430,96,51,6,60,997,65,31,490,563],[1472,97,48,-2,60,1026,66,27,485,560],
          [1500,98,44,-10,57,1046,67,23,481,554]]
        if sun:
            leg=leg[2:]
            for row in leg:
                if row[0]<1250:
                    row[5]=float(np.interp(row[0],[1084,1144,1181,1210,1250],[871,862,851,864,880]))
                    row[6]=61;row[7]=42
        else:
            for row in leg:
                row[5]=float(np.interp(row[0],[995,1144,1305,1500],[682,789,913,1051]))
                row[7]=min(row[7],44)
        sleeve(leg,s,'thigh',34,66,0 if sun else 1)
        split_last(1224,kit+6,kit+9)
        group=kit+9
        boot=[
          [1453,98,50,-6,65,1023,66,24,490,554],
          [1463,97,55,-6,70,1034,67,24,481,557],
          [1521,98,58,-19,73,1073,68,26,474,553],
          [1581,99,55,-20,71,1116,69,25,480,549],
          [1630,100,50,-22,66,1152,70,23,486,548],
          [1700,101,41,-22,53,1205,73,19,490,542],
          [1745,102,40,-20,54,1237,75,17,483,548],
          [1781,103,43,-13,66,1263,76,19,481,557],
          [1811,105,48,5,93,1286,78,21,478,590],
          [1829,107,52,17,109,1295,79,24,476,626],
          [1847,108,54,23,114,1307,81,26,476,639],
          [1868,108,53,23,114,1318,81,25,477,638],
          [1874,108,51,22,112,1321,81,22,478,638]]
        if sun:
            # Folded gold rim around the boot opening
            u,v=grid(42,7);a=2*pi*u
            mesh(s*(98+(53+2*sin(v*pi))*sin(a)),1447+17*v+10*(1-abs(cos(a))),-6+(68+3*sin(v*pi))*cos(a),uv(140+21*sin(a),1037+9*v),mat=1,reverse=s<0,wrap=True)
        if not sun:
            boot=[[1296,93,64,13,84,910,63,28,479,582],[1304,93,67,13,87,916,63,29,479,580],[1367,95,58,12,73,967,65,24,482,570],[1403,97,58,8,70,988,67,25,477,563]]+boot
            for row in boot[4:]:
                row[5]=float(np.interp(row[0],[1453,1700,1800,1847,1874],[1016,1211,1286,1329,1345]))
                row[7]=min(row[7],22)
                if row[0]>1811:row[9]-=13
        sleeve(boot,s,'boot',38,80,1)
        dome(108*s,1868,21,51,6,110,uv(127,1316 if sun else 1342),1,n=28,m=7)
