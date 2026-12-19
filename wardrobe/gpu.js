function Mp(i,t,e){let n=i.getContext("webgl2",{antialias:!0,alpha:!0,preserveDrawingBuffer:!0});if(!n)return;let s=new Zr({canvas:i,context:n,alpha:!0,antialias:!0,preserveDrawingBuffer:!0}),r=!1;s.debug.onShaderError=(F,V,G,Y)=>{r=!0,console.error("Studio shader:",F.getShaderInfoLog(G),F.getShaderInfoLog(Y))};let a=new Gi,o=new xi(-1,1,1,-1,.1,5e3);o.position.z=2e3;let c=new Qe,l=new Wi(t.v,13).setUsage(Gr);for(let[F,V,G]of[["position",3,0],["normal",3,3],["atlasUV",4,6],["params",3,10]])c.setAttribute(F,new Xi(l,V,G));let u=t.skeleton;c.setAttribute("joints",new De(u.joints,4)),c.setAttribute("influence",new pe(u.weights,4)),c.setAttribute("finish",new De(t.ink,1));c.setAttribute("ambient",new De(t.occlusion,1));let d=new qi(u.palette,4,u.bones.length,Ae,Ve);d.needsUpdate=!0;let f=new Zi(t.image);f.flipY=!1,f.anisotropy=Math.min(4,s.capabilities.getMaxAnisotropy());let p=new me(e);p.flipY=!1,p.needsUpdate=!0,p.wrapS=p.wrapT=ui;let atlasRev=0,wigRev=-1,fitRev=-1,pigmentRevision=-1;// Signed diffuse transfer packed in RGBA8. Three.js RGBAFormat and
// UnsignedByteType are the DataTexture defaults. LinearFilter = 1006.
const lookup=new qi(HumanoitOptics.map(),HumanoitOptics.width,HumanoitOptics.height);
lookup.magFilter=lookup.minFilter=1006;lookup.needsUpdate=true;
let x={skinDiffusion:{value:lookup},optics:{value:1},pigments:{value:t.palette},imageMap:{value:f},grain:{value:p},bones:{value:d},rotation:{value:new te},viewport:{value:new te},spread:{value:0},lightMode:{value:0}},y=`precision highp float;
    in vec3 position,normal,params;
    in vec4 atlasUV,joints,influence;
    in float finish,ambient;
    uniform highp sampler2D bones;
    uniform vec4 rotation,viewport;
    uniform float spread;
    out vec3 N,rest,flow;
    out vec4 tex;
    out float mixUV,kind,blocked;
    mat4 bone(float i){
      int y=int(i);
      return mat4(texelFetch(bones,ivec2(0,y),0),texelFetch(bones,ivec2(1,y),0),
                  texelFetch(bones,ivec2(2,y),0),texelFetch(bones,ivec2(3,y),0));
    }
    void main(){
      vec3 p=position,n=normal;rest=position;kind=finish;blocked=ambient/255.;
      if(params.z!=0.){
        vec2 center=vec2(72.*params.z,664.);
        float c=cos(spread),s=sin(spread)*params.z;
        mat2 m=mat2(c*(1.+spread*2.85),-s,s,c);
        p.xy=center+m*(p.xy-center);
        n.xy=transpose(inverse(m))*n.xy;
      }
      mat4 skin=bone(joints.x)*influence.x+bone(joints.y)*influence.y+bone(joints.z)*influence.z+bone(joints.w)*influence.w;
      vec4 r=rotation;
      mat3 orbit=mat3(r.x,0.,-r.y, 0.,1.,0., r.y,0.,r.x);
      mat3 M=mat3(1.,0.,0.,0.,r.z,-r.w,0.,r.w,r.z)*orbit;
      p=M*((skin*vec4(p,1.)).xyz-vec3(0,1068,0));
      flow=vec3(0.,1.,0.);
      if(mod(finish,16.)==4. && atlasUV.x<858. && atlasUV.y<604.){
        vec2 b=atlasUV.zw*(9./512.);
        float r2=dot(b,b);
        flow=M*mat3(skin)*(vec3(2.*b.x,1.-r2,2.*b.y)/(1.+r2));
      }
      if(mod(finish,16.)==10. && atlasUV.x>1162. && atlasUV.x<1405.){
        // Analytical corneal cap in the skinned eye frame. Reflections
        // stay continuous across textured triangles while the eye turns.
        vec2 eye=(atlasUV.xy-vec2(1284.,atlasUV.y>3590.?3730.:3461.))/6.;
        flow=M*mat3(skin)*vec3(eye,10.3);
      }
      N=M*mat3(skin)*n;
      tex=atlasUV/vec4(3648,4096,3648,4096);
      float profile=smoothstep(.81,.987,abs((orbit*skin[2].xyz).x));
      float oblique=smoothstep(.48,.993,abs(r.y));
      mixUV=params.x;
      if(params.y==4.)mixUV*=profile;
      if(params.y==7.)mixUV=1.-params.x*(1.-profile);
      if(params.y==5.)mixUV=mix(mixUV,1.,oblique*smoothstep(608.,661.,position.y)*(1.-smoothstep(816.,861.,position.y))*smoothstep(40.,66.,-position.x*sign(r.y)));
      if(params.y==6.)mixUV*=oblique;
      gl_Position=vec4(p.xy*viewport.xy+viewport.zw,-p.z/2300.,1.);
    }`,m=`precision highp float;
    in vec3 N,rest,flow;
    in vec4 tex;
    in float mixUV,kind,blocked;
    uniform sampler2D imageMap,grain,skinDiffusion;
    uniform float optics;
    // Humanoit src/skin/diffusion.js and src/portrait/cornea.js.
    // See humanoit.js for the MIT notice and profile integration.
    vec3 diffuseProfile(float cosine,vec3 curvature){
      vec3 uv=(sqrt(clamp(curvature/1.5,0.,1.))*64.+.5)/65.;
      float x=(cosine*64.+64.5)/129.;
      vec3 packedDelta=vec3(textureLod(skinDiffusion,vec2(x,uv.r),0.).r,
                            textureLod(skinDiffusion,vec2(x,uv.g),0.).g,
                            textureLod(skinDiffusion,vec2(x,uv.b),0.).b);
      return (packedDelta*255.-128.)/256.;
    }
    float gaussEye(float x){return exp(-x*x);}
    vec3 panelReflection(vec3 R,vec3 L,vec3 power,float aa){
      vec3 right=normalize(cross(vec3(0.,-1.,0.),L)+.00001);
      vec2 panel=vec2(dot(R,right),dot(R,cross(L,right)));
      panel.y+=.061;
      vec2 zone=abs(panel)-vec2(.092,.053);
      float dist=length(max(zone,0.))-.051;
      float box=1.-smoothstep(-aa,aa+.011,dist);
      box*=.68+.32*smoothstep(-.08,.08,panel.y);
      box*=1.-.45*gaussEye((panel.x-.066)/(.007+.28*aa));
      float strip=gaussEye((panel.x+.201)/(.016+aa))*gaussEye(panel.y/.088);
      return power*smoothstep(.5,.95,dot(R,L))*(box*25.+strip*9.+1.92*exp(-11.*dot(panel,panel)));
    }
    uniform float lightMode;
    uniform vec3 pigments[10];
    out vec4 pixel;
    float sq(float t){return t*t;}
    // Cook\u2013Torrance reflectance with GGX distribution and Smith visibility.
    vec3 specular(vec3 n,vec3 l,vec3 f0,float rough){
      vec3 h=normalize(l+vec3(0.,0.,1.));
      float a2=pow(rough,4.),nv=max(.03,n.z),nl=max(.001,dot(n,l));
      float d=a2/(3.14159*sq(sq(max(0.,dot(n,h)))*(a2-1.)+1.));
      float vis=.5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
      return mix(f0,vec3(1.),pow(max(0.,1.-h.z),5.))*vis*d*nl;
    }
    void main(){
      vec3 n=normalize(N);
      n.z=abs(n.z);
      vec3 c=mix(texture(imageMap,tex.xy).rgb,texture(imageMap,tex.zw).rgb,clamp(mixUV,0.,1.));
      int packedKind=int(kind+.5);
      int dye=packedKind/16,k=packedKind-16*dye;
      if(dye==1)c*=pigments[1];
      if(dye>=2){
        float gray=dot(c,vec3(.28,.55,.17));
        c=clamp(pigments[dye]*pow(gray*(dye==2?5.65:1.84),dye==2?.70:.88),0.,1.);
      }
      bool skin=k==0,brass=k==2,metal=brass||k==3,scale=k==8,hair=k==4;
      float rough=skin?.57:brass?.36:metal?.46:scale?.49:hair?.58:k==9?.29:k==7?.72:.50;
      float met=brass?.77:metal?.56:scale?.31:.0;
      vec2 useUV=mixUV>.51?tex.zw:tex.xy;
      vec2 local=useUV*vec2(3648.,4096.)-vec2(1480.,2090.);
      vec2 grainUV=rest.xy/139.+vec2(rest.z*.0047,rest.z*.00377);
      if(all(greaterThanEqual(local,vec2(0.)))&&all(lessThan(local,vec2(1024.))))grainUV=local/1024.;
      vec2 bump=texture(grain,grainUV).rg*2.-1.;
      // Derivatives in the model's millimetre-scale rest space. Calculate
      // before the material branch so adjacent shader invocations stay valid.
      vec3 macroN=n;
      float bend=max(length(dFdx(macroN))/max(.0001,length(dFdx(rest))),
                     length(dFdy(macroN))/max(.0001,length(dFdy(rest))));
      vec3 wetN=length(flow)>3.?normalize(flow):macroN;
      vec3 reflected=reflect(vec3(0.,0.,-1.),wetN);
      float antialias=clamp(.45*length(fwidth(reflected)),.009,.23);
      float tearAA=max(.04,.55*fwidth(rest.y));
      n=normalize(n+vec3(bump*(skin?.072:metal?.22:hair?.036:k==1?.135:k==10?.01:.22),0.));
      n.z=abs(n.z);
      vec3 albedo=pow(max(c,vec3(.00001)),vec3(2.2));
      bool dusk=lightMode>1.5,moon=lightMode>.5&&!dusk;
      vec3 key=normalize(vec3(dusk?.77:-.64,-.58,.88));
      vec3 fill=normalize(vec3(dusk?-.71:.76,-.13,.55));
      vec3 rim=normalize(vec3(dusk?-.85:.84,-.36,-.50));
      vec3 kc=dusk?vec3(1.32,.93,.64):moon?vec3(.86,.95,1.19):vec3(1.04,1.,.94);
      vec3 rc=dusk?vec3(.86,.68,1.):moon?vec3(.52,.77,1.32):vec3(.84,.91,1.05);
      float edge=pow(1.-min(n.z,1.),3.);
      float front=max(0.,dot(n,key)),side=max(0.,dot(n,fill)),back=max(0.,dot(n,rim));
      vec3 diffuse=.43*rc+kc*.75*front+rc*.24*side;
      // Skin maps retain some light from the casting. A broad wrap and a
      // second, cool softbox give depth without relighting those highlights twice.
      float face=1.-smoothstep(496.,523.,rest.y);
      float ax=abs(rest.x);
      float ao=1.;
      float underside=rest.y-473.-.52*clamp(rest.z,-20.,66.);
      if(skin){
        float wrap=clamp((dot(n,key)+.56)/1.56,0.,1.);
        float bounce=clamp(.46+.5*dot(n,fill),0.,1.);
        diffuse=.19*mix(vec3(1.),rc,.46)+kc*.88*wrap+rc*.16*bounce+vec3(.131,.056,.052)*(1.-wrap);
        // Indirect illumination is reduced near contact areas and the sides
        // of the face. The fields stay in bind space as the model turns.
        float lateral=smoothstep(46.,63.,ax)*(1.-smoothstep(46.,88.,rest.z));
        float temple=exp(-sq((rest.y-388.)/62.));
        ao-=.41*lateral*temple;
        ao-=.14*exp(-sq((rest.y-413.)/34.)-sq((ax-61.)/9.)-sq((rest.z-19.)/20.));
        float ear=smoothstep(62.,71.,ax)*(1.-smoothstep(11.,32.,rest.z))*exp(-sq((rest.y-420.)/30.));
        albedo*=1.+ear*vec3(.084,-.105,-.147);
        ao-=.42*ear*exp(-sq((rest.y-418.)/12.)-sq((rest.z-5.)/7.));
        ao-=.10*exp(-sq((rest.y-341.-.006*ax*ax)/15.))*smoothstep(44.,83.,rest.z);
        ao-=.134*exp(-sq((rest.y-506.+.40*ax)/12.))*smoothstep(12.,50.,rest.z)*(1.-smoothstep(67.,98.,rest.z));
        float contour=exp(-sq((rest.y-454.)/10.)-sq((ax-50.)/18.));
        float rouge=exp(-sq((rest.y-432.)/16.)-sq((ax-45.)/19.));
        albedo*=1.+smoothstep(14.,61.,rest.z)*(rouge*vec3(.019,-.032,-.026)-contour*vec3(.038,.067,.038));
        float lips=exp(-sq((rest.y-474.)/9.)-sq(rest.x/21.))*smoothstep(95.,103.,rest.z);
        albedo*=1.+vec3(.034,-.174,-.133)*lips;
        rough-=.103*lips;
        float forearm=smoothstep(129.,167.,ax)*(1.-smoothstep(1240.,1280.,rest.y));
        ao-=.15*exp(-sq((rest.y-805.)/34.)-sq((ax-128.)/38.));
        ao-=.057*exp(-sq((rest.y-875.)/59.)-sq((ax-66.)/22.));
        ao-=.17*exp(-sq((rest.y-531.)/7.)-sq(rest.x/51.));
        float arm=smoothstep(129.,158.,ax)*(1.-smoothstep(1250.,1290.,rest.y));
        // Keep uncovered arms and legs free of garment shadows. Studio
        // occlusion comes from the matched fabric bake. For other looks
        // only the inward-facing thigh and the hollow of the knee are shaded.
        float leg=1.-smoothstep(129.,173.,ax);
        float medial=exp(-sq(ax/42.)-sq((rest.y-1138.)/138.));
        float knee=exp(-sq((rest.y-1401.)/35.)-sq((ax-92.)/36.));
        float hollow=exp(-sq((rest.y-1419.)/22.))*(1.-smoothstep(-58.,-25.,rest.z));
        ao-=.135*medial+.06*hollow*leg;
        albedo*=1.+knee*vec3(.019,-.028,-.024)*smoothstep(18.,59.,rest.z);
        float cubital=exp(-sq((rest.y-856.)/16.))*arm;
        float wrist=exp(-sq((rest.y-1086.)/21.))*arm;
        float inner=(1.-smoothstep(137.,182.,ax))*arm;
        ao-=.115*inner*exp(-sq((rest.y-718.)/97.))+.048*cubital+.039*wrist;
        albedo+=arm*vec3(.015,-.006,-.008)*(.4+cubital);
        diffuse*=1.+arm*(.29*dot(n,key)-.155);
        float knuckle=exp(-sq((rest.y-1144.)/8.))*forearm;
        albedo*=1.+knuckle*vec3(.024,-.065,-.041);
        // Vary the pore and warm/cool breakup across projection boundaries.
        float freckles=textureLod(grain,grainUV*.155,0.).r-.5;
        albedo*=1.+vec3(.127,.15,.17)*freckles+vec3(.14,.08,.18)*bump.y;
        albedo*=mix(vec3(1.03,1.01,1.065),vec3(1.02,1.005,1.014),face);
        diffuse=mix(diffuse,vec3(1.),face*.30);
        if(optics>.5){
          float t=clamp(dot(macroN,key),-1.,1.);
          vec3 radius=vec3(2.12,1.02,.63)*clamp(bend,.025,.92);
          vec3 response=max(vec3(0.),vec3(max(t,0.))+diffuseProfile(t,radius));
          // Preserve softbox fill already present in the projected maps.
          diffuse+=kc*((response-front)*vec3(.78,.52,.41)+.126*(max(t,0.)-.62));
          float lobe=exp(-sq((rest.y-429.)/21.)-sq((ax-66.)/9.))*(1.-smoothstep(3.,31.,rest.z));
          float thin=exp(-sq((rest.y-442.)/7.)-sq((ax-11.)/5.))*smoothstep(85.,105.,rest.z);
          float backlit=max(0.,-dot(macroN,rim));
          diffuse+=rc*(lobe*.33+thin*.19)*backlit*vec3(.97,.39,.19);
        }

        float throat=(1.-smoothstep(45.,78.,rest.z))*(1.-smoothstep(42.,79.,ax));
        // Under the jaw the cast shadow falls away towards the nape.
        float jaw=exp(-sq(underside/24.))*(.22+.78*smoothstep(-8.,44.,rest.z));
        ao-=.48*throat*jaw;
        ao-=.17*exp(-sq((rest.y-524.)/64.)-sq((ax-42.)/16.))*(1.-smoothstep(18.,73.,rest.z));
        float socket=exp(-sq((rest.y-398.)/7.)-sq((ax-30.)/17.));
        float lip=exp(-sq((rest.y-486.)/4.)-sq(rest.x/16.));
        ao-=.152*socket+.132*lip;
        ao-=.155*exp(-sq((rest.y-446.)/3.7)-sq(rest.x/12.))*smoothstep(91.,105.,rest.z);
        ao-=.1*exp(-sq((rest.y-599.)/49.)-sq((ax-117.)/31.));
        ao-=.08*exp(-sq((rest.y-806.)/19.))*smoothstep(65.,95.,rest.z);
        float flushing=exp(-sq((rest.y-429.)/17.)-sq((ax-39.)/20.));
        flushing+=.77*exp(-sq((rest.y-1193.)/45.))*smoothstep(158.,192.,ax);
        flushing+=.63*exp(-sq((rest.y-865.)/33.))*smoothstep(135.,171.,ax);
        albedo*=vec3(1.01,1.02,1.07)+flushing*vec3(.05,-.031,-.022);
        if(!moon&&!dusk)albedo=mix(albedo,vec3(dot(albedo,vec3(.25,.57,.18))),.087);
      }
      vec3 f0=mix(vec3(skin?.031:.043),albedo,met);
      vec3 sheen=specular(n,key,f0,rough)*kc+specular(n,fill,f0,rough+.09)*rc*.54;
      if(skin&&optics>.5){
        float tZone=exp(-sq(ax/17.)-sq((rest.y-409.)/46.))*smoothstep(80.,104.,rest.z);
        float lipFilm=exp(-sq((rest.y-474.)/8.)-sq(rest.x/22.))*smoothstep(94.,103.,rest.z);
        vec3 film=specular(n,key,vec3(.031),.335)*kc+specular(n,fill,vec3(.031),.38)*rc*.5;
        sheen=mix(sheen,film,.22+.17*tZone+.26*lipFilm);
        sheen+=kc*edge*(.14+.86*max(dot(macroN,key),0.))*.075;
      }
      vec3 rgb=albedo*diffuse*(1.-met*.33)*ao+sheen*(skin?.35:metal?.71:.63);
      rgb+=rc*(back*back*(skin?.108:.16)+edge*.032);
      if(skin){
        float seam=smoothstep(467.,492.,rest.y)*(1.-smoothstep(509.,552.,rest.y))
          *(1.-smoothstep(54.,76.,rest.z))*(1.-smoothstep(45.,65.,ax));
        // Both interlocking surfaces receive a common tangent field and colour.
        vec3 neck=mix(vec3(.838,.638,.54),vec3(.853,.65,.56),bump.r+.5);
        if(dye==1)neck*=pigments[1];
        albedo=mix(albedo,pow(neck,vec3(2.2)),.91*seam);
        float tendon=mix(ax-34.+.38*(rest.y-493.),rest.z-4.-.41*(rest.y-474.),smoothstep(24.,47.,ax));
        float throatLight=.76+.19*clamp(1.-.49*rest.x/44.+.23*rest.z/49.,0.,1.)+.083*exp(-sq(tendon/6.))-.107*exp(-sq((tendon+9.)/7.));
        throatLight-=.16*exp(-sq(underside/10.))*smoothstep(2.,43.,rest.z);
        rgb=mix(rgb,albedo*throatLight*ao*mix(vec3(1.),kc,.45),seam*.985);
        float broad=pow(max(0.,dot(n,normalize(vec3(-.26,-.42,.91)))),10.);
        rgb+=ao*(1.-seam)*(.022*broad*kc+.013*rc*pow(side,3.));
      }
      if(k==10){
        // Soft reflected key over the actual cornea with a darker upper limbus.
        float lid=smoothstep(400.,408.,rest.y);
        bool registered=tex.x*3648.>1162. && tex.x*3648.<1405.;
        if(registered)lid=.70*smoothstep(401.,408.,rest.y)-.20*smoothstep(407.,411.,rest.y);
        vec3 h=normalize(vec3(-.238,-.216,1.));
        float sparkle=pow(max(0.,dot(n,h)),260.);
        float bounce=pow(max(0.,dot(n,normalize(vec3(.23,.1,1.)))),780.);
        rgb=albedo*mix(vec3(1.),diffuse,.26)*(.68+.49*lid)+kc*.98*sparkle+rc*.32*bounce;
        if(optics>.5&&registered){
          // The iris is a different atlas island on each eye. The offset
          // follows the gaze, while the tear film remains on the lower lid.
          vec2 uv=tex.xy*vec2(3648.,4096.);
          vec2 iris=(uv-vec2(1284.,uv.y>3590.?3730.:3461.))/36.;
          float corneal=1.-smoothstep(.9,1.12,length(iris));
          float across=clamp((ax-14.)/31.,0.,1.),edgeX=(ax-29.)/14.;
          float center=405.55-1.83*edgeX;
          float opening=sqrt(max(0.,1.-edgeX*edgeX));
          float above=rest.y-center+4.84*opening,below=center+4.08*opening-rest.y;
          float corners=smoothstep(.02,.31,across)*(1.-smoothstep(.76,1.,across));
          float contact=(.32+.68*smoothstep(-.6,4.8,above))*(.49+.51*smoothstep(-.13,1.87,below));
          float visibility=smoothstep(-.4,.68,above)*smoothstep(-.19,.67,below);
          float fresnel=min(.22,.022+.978*pow(1.-clamp(wetN.z,0.,1.),5.));
          vec3 panels=panelReflection(reflected,normalize(vec3(key.x*.52,-.252,.98)),kc,antialias)
                     +panelReflection(reflected,fill,rc*.51,antialias);
          float arc=smoothstep(.08,.48,-dot(iris,key.xy))*gaussEye((length(iris)-.68)/.21);
          float lower=below-.25-.035*sin(41.*across);
          float rimWet=gaussEye(lower/(.065+tearAA))*.11/(.065+tearAA)+.14*gaussEye((lower-.12)/(.24+tearAA));
          vec3 irisLight=albedo*mix(vec3(1.),diffuse,.25)*(.99-.14*corneal+.37*arc);
          rgb=irisLight*contact*mix(vec3(.75,.45,.41),vec3(1.),corners);
          rgb+=visibility*mix(.13,1.,corneal)*fresnel*1.18*(panels+vec3(.31,.42,.62)*smoothstep(-.1,.52,-reflected.y));
          rgb+=rc*corners*rimWet*(.05+.06*gaussEye((across-.65)/.32));
        }
      }
      if(k==11)rgb=albedo*.55;
      if(k==12)rgb=albedo*(.64+.25*front);
      if(hair){
        bool fine=tex.x*3648.<858. && tex.y*4096.<604.;
        float streak=.5+.5*sin(.98*rest.x+.29*rest.z+.04*rest.y);
        if(fine){
          // Two broad longitudinal lobes, offset to suggest the cuticle.
          vec3 tangent=normalize(flow);
          vec3 H=normalize(key+vec3(0.,0.,1.));
          vec3 H2=normalize(fill+vec3(0.,0.,1.));
          float lobe=exp(-sq((dot(tangent,H)+.05)/.19))*front;
          float secondary=exp(-sq((dot(tangent,H2)-.12)/.18))*side;
          float fibres=clamp(.19+dot(c,vec3(2.1,3.4,1.5)),.27,1.18);
          float roots=exp(-sq((tex.y*4096.-35.)/7.));
          rgb=albedo*(.45+.51*front)+(.029*lobe*kc+.022*secondary*rc+.009*back*back*rc)*fibres;
          rgb+=.002*edge*rc+.14*sheen+roots*vec3(.018,.007,.005);
        }else{
          float glint=pow(max(0.,1.-abs(n.y+.21-.18*n.x)),9.);
          rgb=albedo*(.68+.39*front)+rc*(.011*glint+.037*back*back+.004*edge)
             +(.30+.3*streak)*sheen + .003*glint*streak;
        }
      }
      if(k==1){
        // The leather already has a specular weave in the atlas.
        rgb=albedo*(.51*diffuse+.24)+.42*sheen+rc*(.052*back*back+.009*edge);
        rgb+=.016*kc*pow(front,4.)+.012*rc*pow(side,6.);
      }
      if(k==7 && useUV.y*4096.>2750. && useUV.y*4096.<3104. && useUV.x*3648.>1266. && useUV.x*3648.<1466.){
        float band=pow(max(0.,dot(n,normalize(vec3(-.41,-.52,1.)))),10.);
        float softbox=pow(max(0.,dot(n,normalize(vec3(.68,-.49,.52)))),8.);
        float shadow=1.-.21*exp(-sq((rest.y-778.)/23.))-.36*exp(-sq((rest.y-551.)/39.));
        float band2=pow(max(0.,dot(n,normalize(vec3(.22,-.31,1.)))),13.);
        float weft=sin(7.4*rest.x+.054*rest.y+.12*rest.z)*.055;
        float stretch=exp(-sq((rest.y-762.+.083*rest.x)/15.));
        float hairShade=exp(-sq((ax-85.)/33.)-sq((rest.y-578.)/68.))*smoothstep(15.,70.,rest.z);
        rgb=shadow*(1.-.12*stretch+weft-.29*hairShade)*(albedo*diffuse*.65+sheen*.25+.016*band*kc+.003*band2*rc
          +.017*softbox*rc+.026*back*back*rc+.002*edge);
      }
      if(k==7 && useUV.y*4096.>3118. && useUV.y*4096.<3310. && useUV.x*3648.>1262. && useUV.x*3648.<2497.){
        float seam=exp(-sq((useUV.y*4096.-3156.)/1.9));
        rgb=albedo*(diffuse*.79+vec3(.15,.10,.13))+.57*sheen+.038*back*back*rc;
        rgb*=1.-.45*seam;
      }
      if(metal)rgb+=albedo*.43*pow(max(0.,1.-abs(n.y+.27)),6.);
      if(scale)rgb+=.027*kc*pow(max(0.,dot(n,key)),12.);
      // Cosine-weighted hemispherical visibility, baked in neutral space.
      // Contact shading follows the same skinned vertices as the wardrobe.
      rgb*=1.-(hair?.58:k==7?.81:.67)*blocked;
      rgb=rgb/(1.+.27*max(rgb-.62,vec3(0.)));
      pixel=vec4(pow(max(vec3(0.),rgb),vec3(1./2.2)),1.);
    }`,h=new Qi({vertexShader:y,fragmentShader:m,glslVersion:as,uniforms:x,side:ke}),w=new we(c,h);w.frustumCulled=!1,a.add(w);let T=new pe(new Uint32Array(t.all.length),1).setUsage(Gr);c.setIndex(T);let b,R,A,P,N=0,M=0;function v(F,V){l.addUpdateRange(F,V-F),l.needsUpdate=!0}let I=({angle:F,tilt:V,scale:G,x0:Y,y0:X,wings:et})=>{let k=i.width,it=i.height;if(wigRev!==t.wigRevision){v(t.ranges[28]*13,t.ranges[30]*13);wigRev=t.wigRevision}
if(atlasRev!==t.atlasRevision){
  f.needsUpdate=true;
  v(t.ranges[12]*13,t.ranges[14]*13);
  v(t.ranges[88]*13,t.ranges[90]*13);
  v(t.ranges[90]*13,t.ranges[100]*13);
  c.getAttribute("joints").needsUpdate=true;
  c.getAttribute("influence").needsUpdate=true;
  atlasRev=t.atlasRevision;
}
if(fitRev!==t.fitRevision){v(t.upperStart*13,t.upperEnd*13);v(t.swim.upperStart*13,t.swim.upperEnd*13);v(t.knit.upperStart*13,t.knit.upperEnd*13);fitRev=t.fitRevision}
if(pigmentRevision!==t.revision){c.getAttribute("finish").needsUpdate=true;c.getAttribute("ambient").needsUpdate=true;pigmentRevision=t.revision}if((N!==k||M!==it)&&(s.setSize(k,it,!1),N=k,M=it),b!==t.faces&&(T.array.set(t.faces),T.addUpdateRange(0,t.faces.length),T.needsUpdate=!0,c.setDrawRange(0,t.faces.length),b=t.faces),R!==t.expressionRevision&&(v(0,t.ranges[0]*13),R=t.expressionRevision),P!==t.bust+200*Number(t.jacket)?(v(t.upperStart*13,t.upperEnd*13),P=t.bust+200*Number(t.jacket)):A!==t.zip&&v(t.rigStart,t.rigEnd),A=t.zip,d.needsUpdate=!0,x.spread.value=et,x.optics.value=t.optics?1:0,x.lightMode.value=t.light,x.rotation.value.set(Math.cos(F),Math.sin(F),Math.cos(V),Math.sin(V)),x.viewport.value.set(2*G/k,-2*G/it,2*Y/k-1,1-2*X/it),s.render(a,o),r)throw s.dispose(),new Error("Unable to link the studio shaders.")};if(s.compile(a,o),r){s.dispose();return}return I}return uc(Sp);})();

