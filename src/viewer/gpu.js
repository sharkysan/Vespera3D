// Three.js draws a skinned surface in the same calibrated camera space as
// the software renderer. One draw call covers all active costume pieces.
import * as T from 'three';

export function create(canvas,figure,micro){
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,preserveDrawingBuffer:true});
  if(!gl)return;
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true,preserveDrawingBuffer:true});
  let failed=false;
  renderer.debug.onShaderError=(gl,program,vs,fs)=>{
    failed=true;console.error('Studio shader:',gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs))
  };
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,5000);
  camera.position.z=2000;
  const geometry=new T.BufferGeometry();
  const attributes=new T.InterleavedBuffer(figure.v,13).setUsage(T.DynamicDrawUsage);
  for(const [name,size,offset] of [['position',3,0],['normal',3,3],['atlasUV',4,6],['params',3,10]])
    geometry.setAttribute(name,new T.InterleavedBufferAttribute(attributes,size,offset));
  const rig=figure.skeleton;
  geometry.setAttribute('joints',new T.Float32BufferAttribute(rig.joints,4));
  geometry.setAttribute('influence',new T.BufferAttribute(rig.weights,4));
  geometry.setAttribute('finish',new T.Float32BufferAttribute(figure.surface,1));
  const palette=new T.DataTexture(rig.palette,4,rig.bones.length,T.RGBAFormat,T.FloatType);
  palette.needsUpdate=true;
  const atlas=new T.CanvasTexture(figure.image);atlas.flipY=false;
  atlas.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const detail=new T.Texture(micro);detail.flipY=false;detail.needsUpdate=true;detail.wrapS=detail.wrapT=T.RepeatWrapping;
  const uniforms={imageMap:{value:atlas},grain:{value:detail},bones:{value:palette},rotation:{value:new T.Vector4()},
    viewport:{value:new T.Vector4()},spread:{value:0},lightMode:{value:0}};
  const vs=`precision highp float;
    in vec3 position,normal,params;
    in vec4 atlasUV,joints,influence;
    in float finish;
    uniform highp sampler2D bones;
    uniform vec4 rotation,viewport;
    uniform float spread;
    out vec3 N,rest;
    out vec4 tex;
    out float mixUV,kind;
    mat4 bone(float i){
      int y=int(i);
      return mat4(texelFetch(bones,ivec2(0,y),0),texelFetch(bones,ivec2(1,y),0),
                  texelFetch(bones,ivec2(2,y),0),texelFetch(bones,ivec2(3,y),0));
    }
    void main(){
      vec3 p=position,n=normal;rest=position;kind=finish;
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
      N=M*mat3(skin)*n;
      tex=atlasUV/vec4(3648,3328,3648,3328);
      float profile=smoothstep(.81,.987,abs((orbit*skin[2].xyz).x));
      float oblique=smoothstep(.48,.993,abs(r.y));
      mixUV=params.x;
      if(params.y==4.)mixUV*=profile;
      if(params.y==7.)mixUV=1.-params.x*(1.-profile);
      if(params.y==5.)mixUV=mix(mixUV,1.,oblique*smoothstep(608.,661.,position.y)*(1.-smoothstep(816.,861.,position.y))*smoothstep(40.,66.,-position.x*sign(r.y)));
      if(params.y==6.)mixUV*=oblique;
      gl_Position=vec4(p.xy*viewport.xy+viewport.zw,-p.z/2300.,1.);
    }`;
  const fs=`precision highp float;
    in vec3 N,rest;
    in vec4 tex;
    in float mixUV,kind;
    uniform sampler2D imageMap,grain;
    uniform float lightMode;
    out vec4 pixel;
    float sq(float t){return t*t;}
    // Cook–Torrance reflectance with GGX distribution and Smith visibility.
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
      int k=int(kind+.5);
      bool skin=k==0,brass=k==2,metal=brass||k==3,scale=k==8,hair=k==4;
      float rough=skin?.57:brass?.36:metal?.46:scale?.49:hair?.58:k==9?.29:k==7?.72:.50;
      float met=brass?.77:metal?.56:scale?.31:.0;
      vec2 useUV=mixUV>.51?tex.zw:tex.xy;
      vec2 local=useUV*vec2(3648.,3328.)-vec2(1480.,2090.);
      vec2 grainUV=rest.xy/113.+vec2(rest.z*.0032,rest.z*.002);
      if(all(greaterThanEqual(local,vec2(0.)))&&all(lessThan(local,vec2(1024.))))grainUV=local/1024.;
      vec2 bump=texture(grain,grainUV).rg*2.-1.;
      n=normalize(n+vec3(bump*(skin?.127:metal?.26:hair?.06:.32),0.));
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
      if(skin){
        // Wrap the warm diffuse lobe at grazes and soften the atlas lighting.
        float wrap=clamp((dot(n,key)+.42)/1.42,0.,1.);
        diffuse=.50*mix(vec3(1.),rc,.5)+kc*.62*wrap+rc*.13*side+vec3(.086,.02,.014)*(1.-wrap);
        if(rest.y<537.)diffuse=mix(diffuse,vec3(1.),.32);
      }
      float ao=1.;
      if(skin){
        ao-=.28*smoothstep(495.,521.,rest.y)*(1.-smoothstep(523.,553.,rest.y))*(1.-smoothstep(52.,89.,rest.z));
        ao-=.16*smoothstep(1150.,1178.,rest.y)*(1.-smoothstep(1194.,1213.,rest.y))*(1.-smoothstep(152.,183.,abs(rest.x)));
      }
      vec3 f0=mix(vec3(skin?.028:.043),albedo,met);
      vec3 sheen=specular(n,key,f0,rough)*kc+specular(n,fill,f0,rough+.09)*rc*.54;
      vec3 rgb=albedo*diffuse*(1.-met*.33)*ao+sheen*(skin?.35:metal?.71:.63);
      rgb+=rc*(back*back*(skin?.12:.23)+edge*.041);
      if(hair)rgb+=rc*pow(max(0.,1.-abs(n.y+.23-.13*n.x)),9.)*.024;
      if(metal)rgb+=albedo*.43*pow(max(0.,1.-abs(n.y+.27)),6.);
      if(scale)rgb+=.027*kc*pow(max(0.,dot(n,key)),12.);
      rgb=rgb/(1.+.27*max(rgb-.62,vec3(0.)));
      pixel=vec4(pow(max(vec3(0.),rgb),vec3(1./2.2)),1.);
    }`;
  const mat=new T.RawShaderMaterial({vertexShader:vs,fragmentShader:fs,glslVersion:T.GLSL3,uniforms,side:T.DoubleSide});
  const body=new T.Mesh(geometry,mat);body.frustumCulled=false;
  scene.add(body);
  const index=new T.BufferAttribute(new Uint32Array(figure.all.length),1).setUsage(T.DynamicDrawUsage);
  geometry.setIndex(index);
  let lastFaces,revision,zip,bust,width=0,height=0;
  function upload(start,end){
    attributes.addUpdateRange(start,end-start);attributes.needsUpdate=true;
  }
  const draw=({angle,tilt,scale,x0,y0,wings})=>{
    const W=canvas.width,H=canvas.height;
    if(width!==W||height!==H){renderer.setSize(W,H,false);width=W;height=H}
    if(lastFaces!==figure.faces){
      index.array.set(figure.faces);index.addUpdateRange(0,figure.faces.length);
      index.needsUpdate=true;geometry.setDrawRange(0,figure.faces.length);lastFaces=figure.faces;
    }
    if(revision!==figure.expressionRevision){
      upload(0,figure.ranges[0]*13);revision=figure.expressionRevision;
    }
    if(bust!==figure.bust){upload(figure.upperStart*13,figure.upperEnd*13);bust=figure.bust}
    else if(zip!==figure.zip)upload(figure.rigStart,figure.rigEnd);
    zip=figure.zip;
    palette.needsUpdate=true;uniforms.spread.value=wings;uniforms.lightMode.value=figure.light;
    uniforms.rotation.value.set(Math.cos(angle),Math.sin(angle),Math.cos(tilt),Math.sin(tilt));
    uniforms.viewport.value.set(2*scale/W,-2*scale/H,2*x0/W-1,1-2*y0/H);
    renderer.render(scene,camera);
    if(failed){renderer.dispose();throw new Error("Unable to link the studio shaders.")}
  };
  renderer.compile(scene,camera);
  if(failed){renderer.dispose();return}
  return draw;
}
