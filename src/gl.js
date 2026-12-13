import * as T from 'three';
export function create(canvas,o,atlas){
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,preserveDrawingBuffer:true});
 if(!gl)return null;
 const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true,preserveDrawingBuffer:true});
 const mesh=new T.BufferGeometry(),scene=new T.Scene(),cam=new T.Camera();
 for(const [name,data,d] of [['position',o.xyz,3],['normal',o.normal,3],['pigment',o.rgb,3],['chart',o.uv,3],['materialAO',o.finish,2]])mesh.setAttribute(name,new T.BufferAttribute(data,d));
 mesh.setIndex(new T.BufferAttribute(o.index,1));
 const tex=new T.CanvasTexture(atlas);tex.flipY=false;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 const uniforms={map0:{value:tex},orbit:{value:new T.Vector4()},lens:{value:new T.Vector4()},shift:{value:new T.Vector2()},mode:{value:0}};
 const vs=`precision highp float;
 in vec3 position,normal,pigment,chart;
 in vec2 materialAO;
 uniform vec4 orbit,lens;
 uniform vec2 shift;
 out vec3 col,tn,uvw,point;
 out vec2 surface;
 void main(){
   mat3 turn=mat3(orbit.x,0.,-orbit.y, 0.,1.,0., orbit.y,0.,orbit.x);
   mat3 tilt=mat3(1.,0.,0., 0.,orbit.z,orbit.w, 0.,-orbit.w,orbit.z);
   mat3 view=tilt*turn;
   vec3 v=view*(position-vec3(0.,shift));
   gl_Position=vec4(v.xy*lens.xy+lens.zw,-v.z/2300.,1.);
   point=position;col=pigment;uvw=chart;tn=view*normal;surface=materialAO;
 }`;
 const fs=`precision highp float;
 in vec3 col,tn,uvw,point;
 in vec2 surface;
 uniform sampler2D map0;
 uniform float mode;
 uniform vec4 orbit;
 out vec4 pixel;
 float square(float a){return a*a;}
 void main(){
   float t=uvw.z;
   int k=int(surface.x+.5);
   vec3 samp=texture(map0,(uvw.xy+.5)/vec2(1792.,1280.)).rgb*255.;
   vec3 base=mix(col,samp,clamp(t,0.,1.));
   if(t<0.)base*=1.+(samp.r/204.-1.)*(-t*2.85);
   bool warm=abs(mode-1.)<.5,ice=mode>1.5;
   vec3 n=normalize(tn+vec3(0.,0.,.000001));
   float dir=warm?-1.:1.,x=n.x*dir,y=n.y,z=abs(n.z);
   float l=max(0.,-.56*x+.54*y+.63*z),dl=max(0.,.69*x+.13*y+.35*z);
   float h=max(0.,-.325*x+.287*y+.901*z),h2=max(0.,.569*x+.19*y+.80*z);
   float edge=1.-z,rim=pow(max(0.,.956*x+.23*y+.145*z),4.);
   float L=.48+.48*l+.24*dl,spec=0.;
   if(k==0){
     L=mix(.58+.47*l+.22*dl,.874+.15*l+.060*dl,clamp(t,0.,1.));
     spec=10.*pow(h,21.)+rim*35.+6.*edge*edge;
   }else if(k==1){
     L=.84+.24*l+.17*dl;spec=47.*pow(h,245.)+34.*pow(h2,190.)+9.*edge*edge;
     vec2 g=vec2(dir*(point.x-sign(point.x)*31.3)+3.3-8.*orbit.y,point.y-1537.3+5.*orbit.w);
     spec+=38.*(1.-smoothstep(.28,1.38,dot(g,g)));
     g+=vec2(-5.,.7);spec+=33.*(1.-smoothstep(.03,.63,dot(g,g)));
   }else if(k==2){
     float b=abs(y-.27+.12*x);
     L=.81+.23*z;
     spec=(48.*pow(max(0.,1.-b*b),13.)*(.72-.4*x)+7.*pow(edge,3.)+rim*36.)*(.3+.7*col.r/23.)*(.25+.8*samp.r/204.);
   }else if(k==6||k==8){
     L=.41+.57*l+.25*dl+.19*cos(10.*y);
     spec=138.*pow(h,42.)+86.*pow(h2,64.)+rim*74.+23.*pow(edge,3.);
   }else if(k==7)spec=18.*pow(h,16.)+rim*29.;
   else if(k==4||k==5)spec=(k==4?48.:21.)*pow(h,19.)+13.*pow(h2,14.)+rim*35.+9.*edge*edge;
   float ao=1.-min(.87,surface.y*(k==0?.44:k==1?.28:k==2?.76:.85));
   vec3 tint=ice?vec3(.90,1.,1.09):warm?vec3(1.085,1.,.86):vec3(1.014,1.,.987);
   pixel=vec4((base*L*ao+spec*ao*ao*vec3(1.,.956,.912))*tint/255.,1.);
 }`;
 let failed=false;renderer.debug.onShaderError=(g,p,v,f)=>{failed=true;console.error(g.getShaderInfoLog(v),g.getShaderInfoLog(f))};
 const mat=new T.RawShaderMaterial({vertexShader:vs,fragmentShader:fs,glslVersion:T.GLSL3,uniforms,side:T.DoubleSide});
 const body=new T.Mesh(mesh,mat);body.frustumCulled=false;scene.add(body);
 let revision=-1;
 return (state,view,rev)=>{
   const {width,height,light,horns}=state;
   if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
   if(rev!==revision){
     for(const key of ['position','chart','normal'])mesh.getAttribute(key).needsUpdate=true;
     revision=rev;
   }
   const {c,s,a,b,cx,cy,scale,center,pivot}=view;
   uniforms.orbit.value.set(c,s,a,b);uniforms.shift.value.set(center,pivot);
   uniforms.lens.value.set(scale*2/width,scale*2/height,2*cx/width-1,1-2*cy/height);
   uniforms.mode.value=light;
   mesh.setDrawRange(0,o.index.length-(horns?0:o.groups.at(-1)[3]));
   renderer.render(scene,cam);
   if(failed)throw new Error('Unable to link portrait shaders');
 };
}
