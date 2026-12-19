
"use strict";
// The reference-space mesh also drives the software renderer on browsers without WebGL.
class Figure {
  constructor(bin, image,rig,groom=null){
    const [base,ni]=new Uint32Array(bin,0,2);
    const front=groom?(typeof combSilk==='function'?combSilk:require('./salon.js'))(base):null;
    const scalp=base+(front?front.v.length/13:0);
    const nv=scalp+(groom?groom.v.length/13:0);
    this.atlasRevision=0;
    const src=new Int16Array(bin,8,base*12);
    this.faces=new Uint32Array(bin,8+base*24,ni);
    this.ranges=new Uint32Array(bin,8+base*24+ni*4,rig.groups*2);
    this.v=new Float32Array(nv*13);
    this.n=nv;
    this.occlusion=new Uint8Array(nv);
    if(groom){
      const tris=new Uint32Array(ni+front.f.length+groom.f.length);
      tris.set(this.faces);tris.set(front.f,ni);
      for(let i=0;i<groom.f.length;i++)tris[ni+front.f.length+i]=scalp+groom.f[i];
      this.faces=tris;
      this.ranges=new Uint32Array([...this.ranges,nv,tris.length]);
      this.ranges[98]=scalp;this.ranges[99]=ni+front.f.length;
      this.v.set(front.v,13*base);this.v.set(groom.v,13*scalp);
      rig={...rig,groups:rig.groups+1,fibres:rig.fibres.concat(front.fibres),finishes:[...rig.finishes,[scalp,4],[nv,4]]};
      this.bunFibres=Array.from({length:groom.count},(_,i)=>[scalp+groom.cap+i*groom.steps*2,groom.steps,2]);
    }
    this.frame=new Float32Array(nv*5);
    this.image=image;this.rig=rig;this.rigStart=Infinity;this.rigEnd=0;
    for(let i=0,j=0;i<src.length;i+=12,j+=13){
      for(let k=0;k<11;k++) this.v[j+k]=src[i+k]/((k>=3&&k<=5||k==10)?32767:(k>=6?9:12));
      for(const offset of [7,9])if(this.v[j+offset]<-3000)this.v[j+offset]+=65536/9;
      this.v[j+11]=(src[i+11]+16)%8;
      this.v[j+12]=(src[i+11]-this.v[j+11])/8;
      if(this.v[j+12]>1){
        this.rigStart=Math.min(this.rigStart,j);this.rigEnd=j+13;
      }
    }
    this.fibreMask=new Uint8Array(nv);
    for(const [a,rows,cols] of rig.fibres)this.fibreMask.fill(1,a,a+rows*cols);
    if(groom)this.fibreMask.fill(1,scalp+groom.cap);
    this.surface=new Uint8Array(nv);
    this.light=0;this.optics=true;
    let first=0;
    for(const [last,kind] of rig.finishes){this.surface.fill(kind,first,last);first=last}
    this.original=this.v.slice(this.rigStart,this.rigEnd);
    for(let j=this.rigStart;j<this.rigEnd;j+=13)this.v[j+12]=0;
    this.mask=true;this.zip=0;this.jacket=false;
    this.bust=50;this.shape='Teardrop';this.fitRevision=0;
    this.wig='Silk';this.wigRevision=0;
    this.locks=this.v.slice(13*this.ranges[28],13*this.ranges[30]);
    // Ease the nape into the hidden collar and follow the deltoid at the
    // sleeve cap. Save both adjustments before deriving the fit targets.
    for(let j=this.ranges[12]*13;j<this.ranges[14]*13;j+=13){
      const w=Math.min(1,Math.max(0,(505-this.v[j+1])/43));
      this.v[j]*=1-.115*w*w;
      this.v[j+2]*=1-.29*w*w;
      const x=this.v[j],y=this.v[j+1],z=this.v[j+2];
      if(y>460&&y<560){
        const taper=Math.exp(-(((y-514)/24)**2));
        const cord=Math.exp(-(((Math.abs(x)-32+.36*(y-496))/5.9)**2));
        this.v[j]*=1-.073*taper;
        this.v[j+2]+=taper*(1.52*cord-.127*z)*Math.max(0,Math.min(1,z/32));
      }
    }
    const sleeve=rig.sections.find(([a,b,tag])=>a>=this.ranges[90]&&b===this.ranges[92]&&tag==='arm');
    if(sleeve)for(let j=sleeve[0]*13;j<sleeve[1]*13;j+=13){
      const t=Math.min(1,Math.max(0,(643-this.v[j+1])/65));
      this.v[j+1]+=19.5*t*t*(3-2*t);
    }
    this.upperStart=this.ranges[6];
    this.upperEnd=this.ranges[14];
    this.rest=this.v.slice(this.upperStart*13,this.upperEnd*13);
    this.fitDelta=new Float32Array((this.upperEnd-this.upperStart)*3);
    this.normalSum=new Float32Array(this.fitDelta.length);
    this.prepareFit(this.upperStart,this.upperEnd);
    this.swim=Object.create(Figure.prototype);
    const swimStart=this.ranges[40],swimEnd=this.ranges[60];
    Object.assign(this.swim,{v:this.v,all:this.faces,rig,ranges:this.ranges,upperStart:swimStart,upperEnd:swimEnd,
      rest:this.v.slice(swimStart*13,swimEnd*13),fitDelta:new Float32Array((swimEnd-swimStart)*3),
      normalSum:new Float32Array((swimEnd-swimStart)*3),rigStart:Infinity,rigEnd:0});
    this.swim.prepareFit(swimStart,swimEnd);
    const a=this.ranges[90],b=this.ranges[92];
    this.knit=Object.assign(Object.create(Figure.prototype),{v:this.v,all:this.faces,rig,ranges:this.ranges,
      upperStart:a,upperEnd:b,rest:this.v.slice(a*13,b*13),fitDelta:new Float32Array((b-a)*3),
      normalSum:new Float32Array((b-a)*3),rigStart:Infinity,rigEnd:0});
    this.knit.prepareFit(a,b);
    const Skeleton=typeof MotionRig!=='undefined'?MotionRig:require('./motion.js');
    this.skeleton=new Skeleton(this);
    this.cape=false;this.playing=false;
    const Morph=typeof Expressions!=='undefined'?Expressions:require('./expressions.js');
    this.faceRig=new Morph(this);
    this.expression='Neutral';this.strength=0;this.expressionRevision=0;
    this.face='Portrait';this.skin=null;this.hair=null;
    this.palette=dyePalette('#dea482','#1f1820');
    this.revision=0;this.ink=this.surface.slice();
    this.portraitFace={v:this.faceRig.rest,f:this.faces.slice(0,this.ranges[1]),m:this.surface.slice(0,this.ranges[0]),rig:this.faceRig};
  }
  get fittedFace(){return this.face==='Multiview'||this.face==='Sienna'||this.face==='Elise'}
  setFace(label){
    if(this.face===label)return;
    const data=label==='Elise'?this.elise:label==='Classic'?this.classic:label==='Sienna'?this.sienna:label==='Multiview'?this.multiview:this.portraitFace;
    if(!data)return;
    if(this.runwayActive)this.changeBody(false);
    if(label==='Elise'||label==='Sienna'||label==='Multiview'||this.fittedFace)this.refreshPortrait(label);
    this.closed=0;this.liveKey=null;this.liveGain=null;
    const tris=this.all||this.faces;
    this.v.fill(0,0,this.ranges[0]*13);this.v.set(data.v);
    tris.fill(0,0,this.ranges[1]);tris.set(data.f);
    this.surface.fill(0,0,this.ranges[0]);this.surface.set(data.m);
    this.face=label;
    const Morph=typeof Expressions!=='undefined'?Expressions:require('./expressions.js');
    this.faceRig=data.rig||(data.rig=new Morph({...this,faces:tris},data.actions));
    this.faceRig.apply(this.v,this.expression,this.strength);
    this.expressionRevision++;
  }
  installClassic(binary){
    const [n,t]=new Uint32Array(binary,0,2),f=new Uint32Array(binary,8+24*n,t);
    const m=new Uint8Array(binary,8+24*n+4*t,n);
    const v=new Float32Array(n*13),raw=new Int16Array(binary,8,n*12);
    for(let i=0;i<n;i++){
      for(let k=0;k<11;k++)v[i*13+k]=raw[k*n+i]/((k>=3&&k<=5||k===10)?32767:k>=6?9:12);
      for(const o of [7,9])if(v[i*13+o]<-3000)v[i*13+o]+=65536/9;
      v[i*13+11]=raw[11*n+i];
    }
    this.classic={v,f,m};
  }
  animateEyes(time){
    const rig=this.faceRig, t=time*Math.PI/4;
    // Short fixation shifts precede head movement. The pupils settle for
    // different lengths of time and return to centre at the loop boundary.
    const w=rig.constructor.lids(time);
    const gaze=(a,b)=>.5*(Math.tanh(14*(time%8-a))-Math.tanh(11*(time%8-b)));
    const fix=.088*Math.sin(t*6)*Math.sin(t*3);
    const dx=.22*Math.sin(t)-1.04*gaze(1.14,2.21)+.93*gaze(4.65,5.72)-.41*gaze(6.16,6.75)+fix;
    const dy=.19*Math.sin(2*t)-.62*gaze(3.36,4.06)-.26*gaze(5.48,6.12)-.54*fix;
    const gazeScale=this.fittedFace?5.7:3.1;
    const [key,gain]=rig.constructor.performance(this.expression,this.strength,time);
    if(w||this.closed||gain!==this.liveGain||key!==this.liveKey){
      rig.apply(this.v,key,gain);
      this.liveGain=gain;this.liveKey=key;
      const d=rig.shapes.Blink;
      for(const k of rig.lidIDs)for(let j=0;j<3;j++){
        this.v[13*k+j]+=w*d.position[3*k+j];
        this.v[13*k+3+j]+=w*d.normal[3*k+j];
      }
    }
    this.closed=w;
    for(const k of rig.eyes){
      this.v[k*13+6]=rig.rest[k*13+6]+dx*gazeScale;
      this.v[k*13+7]=rig.rest[k*13+7]+dy*gazeScale;
    }
    this.expressionRevision++;
  }
  setJaw(value){
    if(!this.faceRig.shapes.jawOpen||!Number.isFinite(value))return;
    this.faceRig.jaw=Math.max(0,Math.min(1,value));
    this.faceRig.apply(this.v,this.expression,this.strength);
    this.liveKey=null;this.liveGain=null;this.closed=0;this.expressionRevision++;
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
  setWig(cut){
    if(this.wig===cut)return;
    const base=this.locks,offset=13*this.ranges[28],v=this.v;
    const ramp=(t)=>Math.max(0,Math.min(1,t));
    v.set(base,offset);
    for(let i=0;i<base.length;i+=13){
      const h=i+offset,x=base[i],y=base[i+1],z=base[i+2],s=x<0?-1:1;
      const f=ramp((y-370)/196),l=Math.max(0,y-393),back=ramp((-z-10)/65);
      const curl=Math.sin((y-390)*.058+.02*x+.016*z);
      if(cut==='Bob'||cut==='Asymmetric'){
        const a=cut==='Asymmetric';
        const len=a?(s===1?.41:.84):.54;
        v[h]=x*(1-.087*f)+s*f*(a?3:7)*curl;
        v[h+1]=y-(1-len)*l-16*back*f;
        v[h+2]=z+f*(5*curl+8*back);
        v[h+4]/=len+(1-len)*(1-f);
        if(a){const crown=Math.exp(-(((y-343)/53)**2));v[h]+=crown*18*ramp((z+85)/121)}
      }else if(cut==='Ponytail'){
        // A half-up style leaves the sides loose below the tied section.
        v[h]=x*(1-.087*f)+s*f*3*curl;
        v[h+1]=y-.35*l-22*back*f;
        v[h+2]=z+f*(4*curl+9*back);
        v[h+4]*=1+.35*f;
      }else if(cut==='Cascade'){
        v[h]=x+s*f*(8+7*curl);
        v[h+1]=y+l*(.60+.16*back);
        v[h+2]=z+f*f*((1-back)*(14+68*ramp((z+10)/65))-back*37);
        v[h+4]*=.68;
      }else if(cut==='Siren'){
        v[h]=x*(1-.095*f)+s*f*(6+3*curl);
        v[h+1]=y+.47*l;
        v[h+2]=z-f*(42+20*(1-back))+12*f*curl;
        v[h+4]/=1+.47*f;
      }else if(cut==='Spiral'){
        const phase=y*.102+Math.atan2(x,z)*8;
        v[h]=x*(1+.13*f)+f*13*Math.cos(phase);
        v[h+1]=y+.23*l;v[h+2]=z+f*(13*Math.sin(phase)+25*(1-2*back));
      }
      const len=Math.hypot(v[h+3],v[h+4],v[h+5])||1;
      for(let j=3;j<6;j++)v[h+j]/=len;
    }
    this.wig=cut;this.wigRevision++;this.revision++;
    if(this.outfit)this.equip(this.outfit,this.wingSetting);
  }
  static shapes={Teardrop:[0,0,0,0,0],Round:[0,-3,6,0,0],Bell:[0,5,3,4,0],Athletic:[0,-4,-11,-3,0],
    'East-West':[7,1,-2,0,0],'Side-set':[10,0,1,0,0],Slender:[-3,4,-4,-6,0],Asymmetric:[0,0,0,0,1]};
  setBust(size,shape=this.shape){
    if(!Number.isFinite(size))return;
    const next=Math.max(0,Math.min(100,size));
    if(!Object.hasOwn(Figure.shapes,shape))shape='Teardrop';
    if(this.bust===next&&this.shape===shape)return;
    this.shape=shape;this.fitRevision++;
    const swim=this.swim;swim.bust=next;swim.shape=shape;
    swim.applyFit(swim.upperStart,swim.upperEnd,this.ranges[41],this.ranges[61]);
    const knit=this.knit;knit.bust=next;knit.shape=shape;
    knit.applyFit(knit.upperStart,knit.upperEnd,this.ranges[91],this.ranges[93]);
    this.bust=next;
    this.applyFit(this.upperStart,this.upperEnd,this.ranges[7],this.ranges[15]);
  }
  applyFit(first,last,begin,end){
    const v=this.v,start=this.upperStart;
    const rest=this.rest,d=this.fitDelta,n=this.normalSum,f=this.all||this.faces;
    const size=(this.bust-50)/50;
    const [spread,drop,project,width,asym]=Figure.shapes[this.shape];
    n.fill(0,3*(first-start),3*(last-start));
    for(let k=first;k<last;k++){
      const i=(k-start)*3,j=k*13,r=(k-start)*13;
      for(let a=0;a<3;a++){
        v[j+a]=rest[r+a]+size*d[i+a];
        v[j+3+a]=rest[r+3+a];
      }
      if(d[i+2]&&this.shape!=='Teardrop'){
        const x=rest[r],y=rest[r+1],z=rest[r+2],q=Math.abs(x),s=Math.sign(x);
        const a=(q-63)/60,t=(y-739)/57;
        const w=Math.exp(-a*a-t*t)*Math.max(0,Math.min(1,(z-20)/55,(141-q)/23,(y-600)/45,(838-y)/26));
        v[j]+=s*w*(spread+width*a*1.65)*Math.min(1,q/39);
        v[j+1]+=w*(drop+asym*3*s);
        v[j+2]+=w*(project+asym*6*s+width*t+(this.shape==='East-West'?9*a:0));
      }
      // The zipped suit covers the lateral torso. Pull the hidden support
      // mesh clear of both fitted panels, retaining the central neckline.
      if(this.jacket&&k>=this.ranges[12]){
        const y=rest[r+1],q=Math.abs(rest[r]);
        const weight=Math.max(0,Math.min(1,(y-555)/60,(856-y)/75,(q-42)/34));
        v[j]*=1-.13*weight;
        v[j+2]*=1-.24*weight;
      }
    }
    if(!size&&!this.zip&&this.shape==='Teardrop')return;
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
      if((!d[i+2]||(!size&&this.shape==="Teardrop"))&&(j<this.rigStart||j>=this.rigEnd))continue;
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
    value=Math.max(0,Math.min(1,value));
    const Z=y=>{
      const i=Math.max(0,Math.min(rail.length-1.001,y-533)),k=Math.floor(i);
      return rail[k]+(i-k)*(rail[k+1]-rail[k]);
    };
    const travel=333*value,stop=535+travel;
    // Roll the two edges outward progressively, preserving their UVs.
    for(let j=this.rigStart,i=0;j<this.rigEnd;j+=13,i+=13){
      const x=from[i],y=from[i+1],z=from[i+2],kind=from[i+12];
      if(kind===3){
        this.v[j+1]=y+travel;
        this.v[j+2]=z+Z(y+travel)-Z(y)+value*2;
      }else if(kind>=4){
        if(y>=stop){this.v[j]=x;this.v[j+2]=z;continue}
        const d=kind===4||kind===6?-1:1;
        const q=Math.abs(x);
        const open=Math.min(1,(stop-y)/Math.max(48,stop-535)*2.5);
        const width=14+30*Math.exp(-(((y-613)/98)**2))+6*Math.exp(-(((y-710)/62)**2));
        const t=Math.min(1,q/(width+65));
        const gap=width*open*(1-t)*(1-t*t);
        this.v[j]=x+d*gap;
        // Follow the neck radius at the collar and the curved panels below.
        const throat=Math.max(0,Math.min(1,(618-y)/61));
        this.v[j+2]=z+gap*(.17-.53*throat+.15*Math.exp(-(((y-733)/43)**2)));
      }
    }
    this.zip=value;
    const a=this.rigStart/13,b=this.rigEnd/13;
    this.rest.set(this.v.subarray(this.rigStart,this.rigEnd),this.rigStart-this.upperStart*13);
    this.prepareFit(a,b);
    this.applyFit(a,b,this.ranges[9],this.ranges[11]);
  }
  // The independently indexed objects share one vertex buffer and atlas.
  wear(id,spread=false){
    if(id===3||id===4){
      if(!this.priorCut)this.priorCut=this.wig;
      this.setWig(id===3?'Pigtails':'Siren');
    }else if(this.priorCut){
      this.setWig(this.priorCut);this.priorCut=null;
    }
    this.equip([id,id,id,id],spread?2:id===0?1:0);
  }
  installLight(data,elise){
    if(elise&&elise.length!==this.n)throw Error("Wrong Elise lighting data");
    this.eliseAO=elise;
    if(data.length!==this.n*2)throw Error('Incompatible studio lighting bake');
    this.visibility=[data.subarray(0,this.n),data.subarray(this.n)];
  }
  updateLight(parts){
    if(!this.visibility)return;
    const studio=parts[1]===9&&parts[2]===9;
    const key=[this.wig,this.face,studio,this.runwayActive].join('/');
    if(key===this.lightKey)return;
    this.lightKey=key;
    const isElise=this.face==='Elise';
    const map=isElise?this.eliseAO:this.visibility[this.wig==='Silk'?0:1];
    this.occlusion.fill(0);
    if(!map||(!isElise&&this.face!=='Sienna'))return;
    const use=id=>{
      const a=id?this.ranges[id*2-2]:0;
      this.occlusion.set(map.subarray(a,this.ranges[2*id]),a);
    };
    use(0);
    if(this.wig==='Silk')use(49);
    if(!isElise&&this.wig==='Chignon')use(50);
    if(isElise?this.runwayActive:studio)for(const id of [7,46,47,48])use(id);
    // The two fitted surfaces at the throat are parts of the same skin.
    // Suppress contact between them while retaining the collar's shadow.
    const ease=(x,a,b)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
    for(const id of [0,7])for(let i=id?this.ranges[12]:0;i<this.ranges[id*2];i++){
      const y=this.v[13*i+1],z=this.v[13*i+2];
      if(y>439&&y<542&&z<86)this.occlusion[i]*=1-ease(y,440,462)*ease(y,539,511)*ease(z,86,58);
    }
  }
  equip(parts,wingMode){
    this.changeBody?.(this.face==='Elise'&&parts[1]===9&&parts[2]===9&&parts[3]!==0);
    this.updateLight(parts);
    this.outfit=[...parts];this.wingSetting=wingMode;
    if(!this.all)this.all=this.faces;
    const ix=this.ranges;
    if(this.jacket!==(parts[1]===1)){
      this.jacket=parts[1]===1;
      this.applyFit(ix[12],ix[14],ix[13],ix[15]);
    }
    const ids=[0,this.wig==="Chignon"?50:this.wig==="Pigtails"?38:this.wig==='Silk'?49:15,7,...parts.map((style,i)=>modulesBySlot[i][style]).filter(k=>k!=null)];
    if(parts[1]===9)ids.push(48);
    if(parts[1]>=3&&parts[1]<=6)ids.push(40);
    if(parts[2]===4)ids.push(39);
    if(parts[0]===1&&this.mask)ids.push(45);
    dyeFigure(this,parts);
    if(this.wig==="Ponytail")ids.push(35);
    if(wingMode)ids.push(14);
    if(this.cape)ids.push(16);
    const batches=ids.map(k=>this.all.subarray(k?ix[2*k-1]:0,k===49&&this.sleekEnd?this.sleekEnd:k===0&&this.face==="Classic"?this.classic.f.length:ix[2*k+1]));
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
    const profile=this.optics?(typeof HumanoitOptics!=='undefined'?HumanoitOptics:require('./humanoit.js')).map():null;
    const faceMix=step(.81,.987,Math.abs(ca*pose[head+8]+sa*pose[head+10])),garmentMix=step(.48,.993,Math.abs(sa));
    const studio=this.light===0,warm=this.light===2;
    const cw=Math.cos(wings),sw=Math.sin(wings);
    const point=new Float32Array(6),rgb=[0,0,0];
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
      const kind=this.surface[j/13],metal=kind===2||kind===3;
      const half=Math.max(0,(warm?.42:-.48)*xx-.39*yy+.795*zz);
      const rim=Math.pow(Math.max(0,(warm?-1:1)*.956*xx-.27*yy+.10*zz),5);
      const soft=Math.pow(Math.max(0, .26*xx+.13*yy+.957*zz),14);
      if(kind===10&&this.fittedFace){
        // Indirect shadow from the lid stays on the socket as the iris moves.
        const rise=step(401.2,408.5,v[j+1]),cornea=Math.max(0,-.204*xx-.234*yy+.95*zz);
        m[l+3]=.69+.31*rise-.14*step(407,411,v[j+1]);
        m[l+4]=Math.pow(cornea,150)*160+Math.pow(Math.max(0,.252*xx+.093*yy+.963*zz),165)*52;
      }else if(kind===10)m[l+4]+=Math.pow(shine,88)*42;
      if(kind===11)m[l+4]=0;
      const ax=Math.abs(v[j]),ry=v[j+1];
      const underside=ry-473-.52*Math.max(-20,Math.min(66,v[j+2]));
      const occlusion=kind===0?1-.32*Math.exp(-((underside/24)**2))*(.22+.78*step(-8,44,v[j+2]))*step(78,45,v[j+2])*step(79,42,ax)
        -.058*Math.exp(-(((ry-806)/19)**2))*step(65,95,v[j+2])
        -.052*Math.exp(-(((ry-398)/7)**2)-(((ax-30)/17)**2)):1;
      if(studio||warm){
        if(kind===0){
          m[l+3]=(.862+.17*zz+(warm?.10:-.094)*xx-.109*yy)*occlusion;
          m[l+4]=6*edge*edge+Math.pow(half,12)*10+rim*24;
        }
        if(kind===0&&this.fittedFace){
          // One shared normal field across the two interlocking neck rings.
          const collar=step(464,491,ry)*step(547,509,ry)*step(76,53,v[j+2])*step(65,46,ax);
          const frontNeck=step(-5,39,v[j+2]);
          const slope=(ax-34+.38*(ry-493))*step(47,24,ax)+(v[j+2]-4-.41*(ry-474))*step(24,47,ax);
          const throat=(.933+.082*frontNeck-.064*xx+
            .047*Math.exp(-((slope/6)**2))-.057*Math.exp(-(((slope+9)/7)**2))
            -.10*Math.exp(-((underside/10)**2))*step(2,43,v[j+2]))*occlusion;
          m[l+3]+=(throat-m[l+3])*collar;
          m[l+4]*=1-.88*collar;
          const wrap=step(497,470,ry)*step(30,70,v[j+2]);
          m[l+3]+=(.994-m[l+3])*.28*wrap;
          m[l+4]*=1-.57*wrap;
          const silk=this.wig==='Silk';
          const hair=step(37,64,ax)*step(98,57,v[j+2])*Math.exp(-(((ry-420)/85)**2));
          if(silk)m[l+3]*=1-.21*hair;
          m[l+3]*=1-.043*step(42,84,v[j+2])*Math.exp(-(((ry-345-.004*ax*ax)/14)**2));
        }
        if(kind===7&&v[j+7]>2750&&v[j+7]<3104&&v[j+6]>1266&&v[j+6]<1466){
          const tension=Math.exp(-(((ry-762+.083*v[j])/15)**2));
          m[l+3]=.90+.22*zz-.16*xx-.21*yy;
          m[l+4]=Math.pow(half,8)*15+soft*4+rim*21+edge*edge*6;
          const shadow=1-.28*tension-.29*Math.exp(-(((ry-552)/34)**2));
          m[l+3]*=shadow;m[l+4]*=shadow;
        }
        if(metal||kind===8||kind===1){
          m[l+3]=.66+.32*zz+(warm?.24:-.235)*xx-.176*yy;
          m[l+4]=13*edge*edge+Math.pow(half,metal?29:18)*(metal?83:21)+rim*(metal?75:43)+soft*(metal?30:7);
        }
        if(kind===4){
          m[l+4]=m[l+4]*.63+rim*18;
          if(this.wig==='Silk'){
            const sheen=Math.exp(-(((yy+.34-.17*xx)/.21)**2));
            m[l+4]+=sheen*(15-8*xx);
          }
        }
        if(kind===0){
          const shade=.12*step(45,62,ax)*step(86,50,v[j+2])*Math.exp(-(((ry-392)/65)**2))
             +.08*Math.exp(-(((ry-534)/11)**2))+.062*Math.exp(-(((ry-1138)/138)**2+(ax/42)**2));
          m[l+3]*=1-shade;
          if(ry>650&&ry<1270&&ax>127){
            const arm=step(127,157,ax);
            const elbow=Math.exp(-(((ry-856)/16)**2));
            const wrist=Math.exp(-(((ry-1086)/21)**2));
            m[l+3]*=1+arm*(.096*(zz-.81)-.054*xx-.027*elbow-.022*wrist);
          }
        }
        if(kind===1){m[l+3]=.63+.24*zz-.13*xx-.09*yy;m[l+4]=m[l+4]*.62+6*zz}
      }
      // Software path uses the same signed Humanoit profile. A regional
      // curvature estimate replaces screen-space derivatives on the CPU.
      if(profile&&kind===0){
        const sinuous=step(84,108,v[j+2])*step(21,9,ax)*step(462,436,ry)*step(390,414,ry);
        const curvature=.044+.39*sinuous+.13*step(14,5,Math.abs(ry-472))*step(30,20,ax);
        const cosine=Math.max(-1,Math.min(1,(warm?.58:-.52)*xx-.472*yy+.708*zz));
        const k=4*(129*Math.round(64*Math.sqrt(curvature/1.5))+Math.round(64+64*cosine));
        m[l+3]*=1+.078*(Math.max(0,cosine)-.58)+.56*(profile[k]-128)/256;
        m[l+4]+=Math.pow(half,62)*(5.2+5*sinuous);
      }
      if(profile&&kind===10&&this.fittedFace){
        const across=step(14,23,ax)*step(45,36,ax);
        const wet=step(400,406,ry)*step(411,407,ry);
        m[l+3]*=(.66+.34*across)*(.81+.19*wet);
        const spot=Math.max(0,-.284*xx-.255*yy+.924*zz);
        m[l+4]=m[l+4]*.66+Math.pow(spot,260)*113+wet*across*4;
      }
      const shadow=this.occlusion[j/13]/255;
      if(shadow){
        const attenuation=1-shadow*(kind===4?.35:kind===7?.57:.38);
        m[l+3]*=attenuation;
        m[l+4]*=attenuation;
      }
    }
    for(let k=0;k<f.length;k+=3){
      const a=f[k],b=f[k+1],c=f[k+2],A=a*5,B=b*5,C=c*5;
      // The straight cut uses full ribbons, including on the CPU.
      if(this.fibreMask[a]&&!(this.sleekEnd&&a>=this.ranges[96]&&a<this.ranges[98]))continue;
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
            rgb[k]=col;
          }
          if(this.surface[a]===0&&this.fittedFace&&v[q+1]>460&&v[q+1]<560){
            const y=h*v[q+1]+u*v[r+1]+w*v[t+1],d=h*v[q+2]+u*v[r+2]+w*v[t+2];
            const seam=step(467,492,y)*step(552,509,y)*step(76,54,d)*step(65,45,Math.abs(h*v[q]+u*v[r]+w*v[t]));
            rgb[0]+=(216-rgb[0])*.86*seam;rgb[1]+=(164-rgb[1])*.86*seam;rgb[2]+=(140-rgb[2])*.86*seam;
          }
          tintPixel(this.ink[a]>>4,rgb[0],rgb[1],rgb[2],this.palette,rgb);
          for(let k=0;k<3;k++){
            const col=rgb[k],tint=warm?1.11-.111*k:studio?(this.surface[a]===0?.983+.026*k:1.006):1-.025*(1-k);
            output[4*i+k]=(col*l+spec*(1-.108*k))*tint;
          }
          output[4*i+3]=255;
        }
      }
    }
    // Very narrow ribbons can slip between the CPU raster samples. Trace
    // their projected axes with fractional pixel coverage after depth testing.
    // The strand positions, width, colour and movement come from the mesh.
    for(const [start,count,cols] of (this.wig==='Silk'?(this.sleekEnd?[]:this.rig.fibres):this.wig==='Chignon'?this.bunFibres:[])){
      const a=start*13, dye=this.ink[start]>>4;
      const index=4*(Math.floor(v[a+6])+3648*Math.floor(v[a+7]));
      tintPixel(dye,tex[index],tex[index+1],tex[index+2],this.palette,rgb);
      let px=0,py=0,pz=0,r0=0;
      for(let j=0;j<count;j++){
        const b=(start+j*cols)*5,c=b+(cols-1)*5;
        const x=(m[b]+m[c])*.5,y=(m[b+1]+m[c+1])*.5,z=(m[b+2]+m[c+2])*.5;
        const r=Math.max(.067,Math.hypot(m[c]-m[b],m[c+1]-m[b+1])*.41);
        if(j){
          const dx=x-px,dy=y-py,n=Math.max(.001,dx*dx+dy*dy);
          const pad=Math.max(r0,r)+.5;
          const x0=Math.max(0,Math.ceil(Math.min(px,x)-pad)),x1=Math.min(W-1,Math.floor(Math.max(px,x)+pad));
          const y0=Math.max(0,Math.ceil(Math.min(py,y)-pad)),y1=Math.min(H-1,Math.floor(Math.max(py,y)+pad));
          for(let h=y0;h<=y1;h++)for(let k=x0;k<=x1;k++){
            const q=h*W+k,t=((k-px)*dx+(h-py)*dy)/n;
            if(t<0||t>=1||pz+(z-pz)*t<depth[q]-.01)continue;
            const distance=Math.abs((k-px)*dy-(h-py)*dx)/Math.sqrt(n);
            const radius=r0+(r-r0)*t;
            const opacity=Math.min(1,2*radius,radius+.5-distance);
            if(opacity<=0)continue;
            const old=output[q*4+3]/255*(1-opacity),total=opacity+old;
            for(let l=0;l<3;l++)output[4*q+l]=(old*output[4*q+l]+opacity*(rgb[l]+m[b+4]*.4))/total;
            output[4*q+3]=255*total;
          }
        }
        px=x;py=y;pz=z;r0=r;
      }
    }
  }
}
if(typeof module!='undefined')module.exports=Figure;

