"use strict";
// The reference-space mesh also drives the software renderer on browsers without WebGL.
class Figure {
  constructor(bin, image,rig){
    const [nv,ni]=new Uint32Array(bin,0,2);
    const src=new Int16Array(bin,8,nv*12);
    this.faces=new Uint32Array(bin,8+nv*24,ni);
    this.ranges=new Uint32Array(bin,8+nv*24+ni*4,34);
    this.v=new Float32Array(nv*13);
    this.n=nv;
    this.frame=new Float32Array(nv*5);
    this.image=image;this.rig=rig;this.rigStart=Infinity;this.rigEnd=0;
    for(let i=0,j=0;i<src.length;i+=12,j+=13){
      for(let k=0;k<11;k++) this.v[j+k]=src[i+k]/((k>=3&&k<=5||k==10)?32767:(k>=6?9:12));
      this.v[j+11]=(src[i+11]+16)%8;
      this.v[j+12]=(src[i+11]-this.v[j+11])/8;
      if(this.v[j+12]>1){
        this.rigStart=Math.min(this.rigStart,j);this.rigEnd=j+13;
      }
    }
    this.original=this.v.slice(this.rigStart,this.rigEnd);
    for(let j=this.rigStart;j<this.rigEnd;j+=13)this.v[j+12]=0;
    this.zip=0;
    this.bust=50;
    this.upperStart=this.ranges[6];
    this.upperEnd=this.ranges[14];
    this.rest=this.v.slice(this.upperStart*13,this.upperEnd*13);
    this.fitDelta=new Float32Array((this.upperEnd-this.upperStart)*3);
    this.normalSum=new Float32Array(this.fitDelta.length);
    this.prepareFit(this.upperStart,this.upperEnd);
    const Skeleton=typeof MotionRig!=='undefined'?MotionRig:require('./motion.js');
    this.skeleton=new Skeleton(this);
    this.cape=false;this.playing=false;
    const Morph=typeof Expressions!=='undefined'?Expressions:require('./expressions.js');
    this.faceRig=new Morph(this);
    this.expression='Neutral';this.strength=0;this.expressionRevision=0;
  }
  express(name,strength=1){
    const key=Object.hasOwn(this.faceRig.shapes,name)?name:'Neutral';
    const gain=key==='Neutral'||!Number.isFinite(strength)?0:Math.max(0,Math.min(1,strength));
    if(key===this.expression&&this.strength===gain)return;
    this.faceRig.apply(this.v,key,gain);
    this.expression=key;this.strength=gain;this.expressionRevision++;
  }
  // Calculate displacements in reference space, before any camera transforms.
  // Each piece of hardware follows the same local field as the panel beneath it.
  prepareFit(first,last){
    const curve=this.rig.volume;
    function ramp(a,b,x){const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
    for(let k=first;k<last;k++){
      const j=k*13,i=(k-this.upperStart)*3;
      const x=this.v[j],y=this.v[j+1],z=this.v[j+2],q=Math.abs(x);
      const d=this.fitDelta;
      d[i]=d[i+1]=d[i+2]=0;
      if(y<=590||y>=847||z<12||q>144)continue;
      const support=ramp(15,80,z)*ramp(145,113,q);
      const jacket=k>=this.ranges[8]&&k<this.ranges[10];
      const bridge=jacket?23:9;
      const center=54+7*ramp(640,746,y);
      const local=(Math.sqrt(x*x+bridge*bridge)-center)/68;
      const round=Math.exp(-local*local);
      const t=y-590,at=t|0;
      const full=curve[at]+(curve[at+1]-curve[at])*(t-at);
      const softness=ramp(596,721,y)*ramp(835,768,y);
      const weight=support*softness;
      // Distribute volume through width, height and projection. Keep the
      // neckline anchored and allow the lower edge to settle with gravity.
      d[i]=x*.075*weight*(1-.42*ramp(103,133,q));
      d[i+1]=(.078*(y-722)+3.1)*weight*(.45+.55*round);
      d[i+2]=support*(full*(round*(jacket?.336:.402)+(jacket?.084:.032))+softness*.85);
    }
  }
  setBust(size){
    if(!Number.isFinite(size))return;
    const next=Math.max(0,Math.min(100,size));
    if(this.bust===next)return;
    this.bust=next;
    this.applyFit(this.upperStart,this.upperEnd,this.ranges[7],this.ranges[15]);
  }
  applyFit(first,last,begin,end){
    const v=this.v,start=this.upperStart;
    const rest=this.rest,d=this.fitDelta,n=this.normalSum,f=this.all||this.faces;
    const size=(this.bust-50)/50;
    n.fill(0,3*(first-start),3*(last-start));
    for(let k=first;k<last;k++){
      const i=(k-start)*3,j=k*13,r=(k-start)*13;
      for(let a=0;a<3;a++){
        v[j+a]=rest[r+a]+size*d[i+a];
        v[j+3+a]=rest[r+3+a];
      }
    }
    if(!size&&!this.zip)return;
    // Rebuild area-weighted normals on the displaced surfaces. This avoids
    // baked illumination at the old size and works in the CPU renderer too.
    for(let h=begin;h<end;h+=3){
      const a=f[h],b=f[h+1],c=f[h+2];
      if(a<first||a>=last)continue;
      const A=a*13,B=b*13,C=c*13;
      const ax=v[B]-v[A],ay=v[B+1]-v[A+1],az=v[B+2]-v[A+2];
      const bx=v[C]-v[A],by=v[C+1]-v[A+1],bz=v[C+2]-v[A+2];
      const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
      for(let j=h;j<h+3;j++){
        const i=(f[j]-start)*3;
        n[i]+=nx;n[i+1]+=ny;n[i+2]+=nz;
      }
    }
    for(let k=first;k<last;k++){
      const i=(k-start)*3,j=k*13;
      if((!d[i+2]||!size)&&(j<this.rigStart||j>=this.rigEnd))continue;
      const x=n[i],y=n[i+1],z=n[i+2],l=Math.sqrt(x*x+y*y+z*z);
      if(l>1e-6){
        const w=(v[j+3]*x+v[j+4]*y+v[j+5]*z<0?-1:1)/l;
        v[j+3]=x*w;v[j+4]=y*w;v[j+5]=z*w;
      }
    }
  }
  unzip(value){
    if(this.zip===value)return;
    const rail=this.rig.zipDepth,from=this.original;
    this.v.set(this.rest.subarray(this.rigStart-this.upperStart*13,this.rigEnd-this.upperStart*13),this.rigStart);
    const Z=y=>rail[Math.round(y)-533];
    const pull=535+176*value;
    for(let j=this.rigStart,i=0;j<this.rigEnd;j+=13,i+=13){
      const y=from[i+1];
      if(from[i+12]===2){
        const f=Math.max(0,Math.min(1,(pull-y)/Math.max(1,711-y)));
        const t=Math.pow(f,.85),x=from[i],dx=from[i+8]-x;
        this.v[j]=x+t*dx;
        this.v[j+2]=from[i+2]+(from[i+9]-from[i+2])*t+Math.abs(dx)*.54*t*(1-t);
      }else if(from[i+12]===3){
        this.v[j+1]=y+176*value;
        this.v[j+2]=from[i+2]-Z(y)+Z(y+176*value)-4*value;
      }
    }
    this.zip=value;
    const a=this.rigStart/13,b=this.rigEnd/13;
    this.rest.set(this.v.subarray(this.rigStart,this.rigEnd),this.rigStart-this.upperStart*13);
    this.prepareFit(a,b);
    this.applyFit(a,b,this.ranges[9],this.ranges[11]);
  }
  // The 17 independently indexed objects share one vertex buffer and atlas.
  wear(id,spread=false){
    this.equip([id,id,id,id],spread?2:id===0?1:0);
  }
  equip(parts,wingMode){
    if(!this.all)this.all=this.faces;
    const ix=this.ranges;
    const ids=[0,15,7,...parts.map((style,i)=>style<0?-1:1+3*i+style+(i>=2?1:0)).filter(k=>k>=0)];
    if(wingMode)ids.push(14);
    if(this.cape)ids.push(16);
    const batches=ids.map(k=>this.all.subarray(k?ix[2*k-1]:0,ix[2*k+1]));
    this.faces=new Uint32Array(batches.reduce((n,b)=>n+b.length,0));
    let off=0;
    for(const b of batches){this.faces.set(b,off);off+=b.length}
    this.drawRanges=ids.map(k=>[k?ix[k*2-2]:0,ix[k*2]]);
  }
  raster(p,W,H,output,tex){
    const {angle,tilt,x0,y0,scale,wings}=p;
    let v=this.v,m=this.frame,f=this.faces;
    if(!this.depth||this.depth.length!==W*H) this.depth=new Float32Array(W*H);
    const depth=this.depth;depth.fill(-1e7);
    const ca=Math.cos(angle),sa=Math.sin(angle),ct=Math.cos(tilt),st=Math.sin(tilt);
    function step(a,b,k){const t=Math.min(1,Math.max(0,(k-a)/(b-a)));return t*t*(3-2*t)}
    const pose=this.skeleton.palette,head=this.skeleton.head*16;
    const faceMix=step(.81,.987,Math.abs(ca*pose[head+8]+sa*pose[head+10])),garmentMix=step(.48,.993,Math.abs(sa));
    const cw=Math.cos(wings),sw=Math.sin(wings);
    const point=new Float32Array(6);
    const masks=this.masks||(this.masks=new Float32Array(this.n));
    for(const [first,last] of this.drawRanges)for(let j=first*13,l=first*5;j<last*13;j+=13,l+=5){
      let x=v[j],y=v[j+1]-1068,z=v[j+2],nx=v[j+3],ny=v[j+4],nz=v[j+5],s=v[j+12];
      if(s){
        const a=x-s*72,b=y+404;
        x=s*72+a*cw*(1+wings*2.85)+s*sw*b;
        y=-404+b*cw-s*sw*a;
        const n=nx*cw+s*ny*sw;ny=ny*cw-s*nx*sw;nx=n;
      }
      this.skeleton.transform(j/13,x,y+1068,z,nx,ny,nz,point);
      x=point[0];y=point[1]-1068;z=point[2];
      nx=point[3];ny=point[4];nz=point[5];
      let d=ca*z-sa*x,nd=ca*nz-sa*nx;
      m[l]=x0+scale*(ca*x+sa*z);
      m[l+1]=y0+scale*(ct*y+st*d);
      m[l+2]=ct*d-st*y;
      const xx=nx*ca+nz*sa, yy=ct*ny+st*nd, zz=Math.abs(ct*nd-st*ny);
      const edge=Math.max(0,1-zz),shine=Math.max(0,xx*-.31+yy*-.38+zz*.87);
      m[l+3]=.79+.23*zz-.12*xx-.14*yy;
      m[l+4]=edge*edge*32+Math.pow(shine,18)*(6+v[j+11]*13);
      if(v[j+11]===5){
        let valid=step(608,661,y+1068)*step(861,816,y+1068);
        masks[j/13]=valid*step(40,66,-x*Math.sign(sa))*garmentMix;
        m[l+3]=.901+.1*zz-.086*xx-.07*yy;
        m[l+4]=15*edge*edge+Math.pow(shine,24)*9;
      }else if(v[j+11]===3){
        const band=Math.pow(Math.max(0,1-Math.abs(yy+.21-.15*xx)),6);
        m[l+3]=.69+.27*zz-.20*xx-.10*yy;
        m[l+4]=edge**3*12+band*(7+9*zz)*Math.max(.16,1-xx);
      }else if(v[j+11]>=3){
        m[l+3]=.951+.059*zz-.064*xx-.046*yy;
        m[l+4]=6*edge*edge+Math.pow(shine,26)*4.5;
      }
    }
    for(let k=0;k<f.length;k+=3){
      const a=f[k],b=f[k+1],c=f[k+2],A=a*5,B=b*5,C=c*5;
      const x=m[A],y=m[A+1],x1=m[B],y1=m[B+1],x2=m[C],y2=m[C+1];
      const lx=Math.max(0,Math.ceil(Math.min(x,x1,x2))),hx=Math.min(W-1,Math.max(x,x1,x2)|0);
      if(lx>hx)continue;
      const ly=Math.max(0,Math.ceil(Math.min(y,y1,y2))),hy=Math.min(H-1,Math.max(y,y1,y2)|0);
      if(ly>hy)continue;
      const dx1=x1-x,dx2=x2-x,dy1=y1-y,dy2=y2-y,det=dx1*dy2-dx2*dy1;
      if(Math.abs(det)<.00001)continue;
      const iu=dy2/det,iv=-dy1/det,ju=-dx2/det,jv=dx1/det;
      const q=a*13,r=b*13,t=c*13;
      for(let iy=ly;iy<=hy;iy++){
        let u=(lx-x)*iu+(iy-y)*ju,w=(lx-x)*iv+(iy-y)*jv;
        for(let ix=lx,i=iy*W+lx;ix<=hx;ix++,i++,u+=iu,w+=iv){
          const h=1-u-w;if(u<-.00002||w<-.00002||h<-.00002)continue;
          const z=h*m[A+2]+u*m[B+2]+w*m[C+2];if(z<=depth[i])continue;
          depth[i]=z;
          const l=h*m[A+3]+u*m[B+3]+w*m[C+3],spec=h*m[A+4]+u*m[B+4]+w*m[C+4];
          let blend=h*v[q+10]+u*v[r+10]+w*v[t+10];
          if(v[q+11]===4||v[q+11]===7||v[r+11]===7||v[t+11]===7){
            const A=v[q+11]===7?1-v[q+10]*(1-faceMix):v[q+10]*faceMix;
            const B=v[r+11]===7?1-v[r+10]*(1-faceMix):v[r+10]*faceMix;
            const C=v[t+11]===7?1-v[t+10]*(1-faceMix):v[t+10]*faceMix;
            blend=h*A+u*B+w*C;
          }
          if(v[q+11]===5)blend+=(1-blend)*(masks[a]*h+masks[b]*u+masks[c]*w);
          if(v[q+11]===6)blend*=garmentMix;
          const X=h*v[q+6]+u*v[r+6]+w*v[t+6],Y=h*v[q+7]+u*v[r+7]+w*v[t+7];
          const X2=h*v[q+8]+u*v[r+8]+w*v[t+8],Y2=h*v[q+9]+u*v[r+9]+w*v[t+9];
          const i1=4*((X|0)+(Y|0)*3648),i2=4*((X2|0)+(Y2|0)*3648);
          let frac=X-(X|0),fy=Y-(Y|0),frac2=X2-(X2|0),fy2=Y2-(Y2|0);
          for(let k=0;k<3;k++){
            const j=i1+k,s=i2+k;
            let col=(1-fy)*((1-frac)*tex[j]+frac*tex[j+4])+fy*((1-frac)*tex[j+14592]+frac*tex[j+14596]);
            if(blend>0)col=col*(1-blend)+blend*((1-fy2)*((1-frac2)*tex[s]+frac2*tex[s+4])+fy2*((1-frac2)*tex[s+14592]+frac2*tex[s+14596]));
            output[4*i+k]=col*l+spec*(1-.13*k);
          }
          output[4*i+3]=255;
        }
      }
    }
  }
}
if(typeof module!='undefined')module.exports=Figure;
function webGL(canvas,figure) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
  if(!gl)return;
  const program=gl.createProgram();
  function attach(type,src) {
    const s=gl.createShader(type);
    gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
  }
  attach(gl.VERTEX_SHADER,`
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec4 imageUV;
    layout(location=3) in vec3 info;
    layout(location=4) in uvec4 joints;
    layout(location=5) in vec4 weights;
    layout(std140) uniform Bones {mat4 skin[${figure.skeleton.bones.length}];};
    uniform vec4 rot, cam;
    uniform float spread;
    out vec3 norm;
    out vec4 tex;
    out vec2 props;
    void main(){
      vec3 pos=position-vec3(0,1068,0);
      vec3 n=normal;
      float side=info.z;
      if(side!=0.0){
        vec2 pin=vec2(72.*side,-404);
        float c=cos(spread),s=side*sin(spread);
        float r=1.+2.85*spread;
        mat2 wing=mat2(c*r,-s,s,c);
        pos.xy=pin+wing*(pos.xy-pin);
        n.xy=transpose(inverse(wing))*n.xy;
      }
      mat4 pose=skin[joints.x]*weights.x+skin[joints.y]*weights.y+skin[joints.z]*weights.z+skin[joints.w]*weights.w;
      pos.y+=1068.;
      pos=(pose*vec4(pos,1.)).xyz;
      pos.y-=1068.;
      n=mat3(pose)*n;
      mat3 orbit=mat3(rot.x,0.,-rot.y, 0.,1.,0.,rot.y,0.,rot.x);
      mat3 pitch=mat3(1.,0.,0.,0.,rot.z,-rot.w,0.,rot.w,rot.z);
      pos=pitch*orbit*pos;
      norm=pitch*orbit*n;
      tex=imageUV/vec4(3648,3328,3648,3328);
      props=info.xy;
      float oblique=smoothstep(.48,.993,abs(rot.y));
      float profile=smoothstep(.81,.987,abs((orbit*pose[2].xyz).x));
      if(info.y==4.)props.x*=profile;
      if(info.y==7.)props.x=1.-info.x*(1.-profile);
      if(info.y==5.){
        float valid=smoothstep(608.,661.,position.y)*(1.-smoothstep(816.,861.,position.y));
        props.x=mix(info.x,1.,oblique*valid*smoothstep(40.,66.,-position.x*sign(rot.y)));
      }
      if(info.y==6.)props.x*=oblique;
      gl_Position=vec4(pos.xy*cam.xy+cam.zw,-pos.z/2300.,1.);
    }
  `);
  attach(gl.FRAGMENT_SHADER,`
    in vec3 norm;
    in vec4 tex;
    in vec2 props;
    uniform sampler2D original;
    out vec4 outputColor;
    void main(){
      vec3 n=normalize(norm);
      n.z=abs(n.z);
      vec3 base=mix(texture(original,tex.xy).rgb,texture(original,tex.zw).rgb,props.x);
      float rim=pow(1.-min(1.,n.z),2.5);
      float shine=pow(max(dot(n,normalize(vec3(-.31,-.38,.87))),0.),22.);
      vec3 color=base*(.805+.225*n.z-.125*n.x-.14*n.y);
      color+=mix(vec3(.23,.17,.12),vec3(.18,.25,.33),smoothstep(-.8,.8,n.x))*rim*(.76-.26*n.y);
      color+=vec3(1.,.86,.69)*shine*(.021+props.y*.05);
      color+=vec3(.015,.022,.035)*(.48+.5*n.x);
      if(props.y==5.){
        color=base*(.901+.1*n.z-.086*n.x-.07*n.y)+vec3(.07,.07,.09)*rim+.038*shine;
      }else if(props.y==3.){
        float band=pow(max(0.,1.-abs(n.y+.21-.15*n.x)),6.);
        color=base*(.69+.27*n.z-.20*n.x-.10*n.y);
        color+=vec3(.045,.051,.075)*rim+vec3(.053,.057,.072)*band*(.49+.58*n.z)*max(.16,1.-n.x);
      }else if(props.y>2.5){
        color=base*(.951+.059*n.z-.064*n.x-.046*n.y);
        color+=vec3(.022,.025,.03)*rim+vec3(.017,.014,.012)*shine;
      }
      outputColor=vec4(color,1.);
    }
  `);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const attrib=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,attrib);
  gl.bufferData(gl.ARRAY_BUFFER,figure.v,gl.STATIC_DRAW);
  for(let [i,size,off] of [[0,3,0],[1,3,3],[2,4,6],[3,3,10]]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,size,gl.FLOAT,false,52,off*4);
  }
  const joints=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,joints);
  gl.bufferData(gl.ARRAY_BUFFER,figure.skeleton.joints,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(4);gl.vertexAttribIPointer(4,4,gl.UNSIGNED_BYTE,0,0);
  const weights=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,weights);
  gl.bufferData(gl.ARRAY_BUFFER,figure.skeleton.weights,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(5);gl.vertexAttribPointer(5,4,gl.FLOAT,false,0,0);
  const bones=gl.createBuffer();gl.bindBuffer(gl.UNIFORM_BUFFER,bones);
  gl.bufferData(gl.UNIFORM_BUFFER,figure.skeleton.palette.byteLength,gl.DYNAMIC_DRAW);
  gl.uniformBlockBinding(program,gl.getUniformBlockIndex(program,'Bones'),0);
  gl.bindBufferBase(gl.UNIFORM_BUFFER,0,bones);
  const indices=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,figure.faces,gl.STATIC_DRAW);
  const tex=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,figure.image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const ext=gl.getExtension('EXT_texture_filter_anisotropic');
  if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  const [r,c,w]=['rot','cam','spread'].map(name=>gl.getUniformLocation(program,name));
  gl.enable(gl.DEPTH_TEST);
  let lastExpression=figure.expressionRevision;
  let lastFaces=figure.faces,lastZip=figure.zip,lastBust=figure.bust;
  return ({angle,tilt,x0,y0,scale,wings})=>{
    if(lastExpression!==figure.expressionRevision){
      gl.bindBuffer(gl.ARRAY_BUFFER,attrib);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,figure.v,0,figure.ranges[0]*13);
      lastExpression=figure.expressionRevision;
    }
    if(lastBust!==figure.bust){
      const start=figure.upperStart*13,end=figure.upperEnd*13;
      gl.bindBuffer(gl.ARRAY_BUFFER,attrib);
      gl.bufferSubData(gl.ARRAY_BUFFER,start*4,figure.v,start,end-start);
      lastBust=figure.bust;lastZip=figure.zip;
    }else if(lastZip!==figure.zip){
      gl.bindBuffer(gl.ARRAY_BUFFER,attrib);
      gl.bufferSubData(gl.ARRAY_BUFFER,figure.rigStart*4,figure.v,figure.rigStart,figure.rigEnd-figure.rigStart);
      lastZip=figure.zip;
    }
    if(lastFaces!==figure.faces){
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,figure.faces,gl.STATIC_DRAW);
      lastFaces=figure.faces;
    }
    gl.bindBuffer(gl.UNIFORM_BUFFER,bones);
    gl.bufferSubData(gl.UNIFORM_BUFFER,0,figure.skeleton.palette);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(r,Math.cos(angle),Math.sin(angle),Math.cos(tilt),Math.sin(tilt));
    gl.uniform4f(c,2*scale/canvas.width,-2*scale/canvas.height,2*x0/canvas.width-1,1-2*y0/canvas.height);
    gl.uniform1f(w,wings);gl.drawElements(gl.TRIANGLES,figure.faces.length,gl.UNSIGNED_INT,0);
  };
}
