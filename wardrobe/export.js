
"use strict";
// Standard glTF 2.0 snapshot. Each worn part becomes a named, editable mesh.
// The portable material chooses one of the viewer's UV projections per triangle.
function glb(figure,jpeg,selection,spread,includeShape=false,dyes={}){
  const doc={
    asset:{version:'2.0',generator:'Vespera Studio 4.7',copyright:figure.rig.license+' Anatomical profiles from MakeHuman CC0 assets.'},
    scene:0,scenes:[{name:'Vespera',nodes:[]}],nodes:[],meshes:[],buffers:[{}],bufferViews:[],accessors:[],
    materials:[
      ['Skin',.57,0],['Black leather',.46,0],['Brass',.32,.79],
      ['Burnished bronze',.45,.59],['Raven hair',.54,.01],['Horn',.57,0],
      ['Wing membrane',.54,0],['Brocade',.75,0],['Lacquered scales',.42,.33],['Garnet',.21,.24],['Cornea',.16,0],['Lash',.66,0],['Oral surfaces',.65,0]
    ].map(([name,roughnessFactor,metallicFactor])=>({name:'Vespera · '+name,doubleSided:true,
      pbrMetallicRoughness:{baseColorTexture:{index:0},roughnessFactor,metallicFactor}})),
    textures:[{source:0}],images:[{mimeType:'image/jpeg'}]
  };
  const bytes=[],encoder=new TextEncoder();
  let length=0;
  function view(data,target){
    const index=doc.bufferViews.length;
    doc.bufferViews.push({buffer:0,byteOffset:length,byteLength:data.byteLength,target});
    length+=(data.byteLength+3)&~3;
    bytes.push(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));
    return index;
  }
  function accessor(data,type,channels,extra={}){
    const isIndex=data instanceof Uint32Array;
    const bufferView=view(data,isIndex?34963:(type==="MAT4"||extra.clip)?undefined:34962);
    delete extra.clip;
    doc.accessors.push({bufferView,componentType:isIndex?5125:data instanceof Uint8Array?5121:5126,count:data.length/channels,type,...extra});
    return doc.accessors.length-1;
  }
  doc.images[0].bufferView=view(jpeg);
  const names=['Face','Ram horns','Cat ears','Sun diadem','Bronze armour','Nightfall jacket','Sun breastplate','Torso','Scale belt','Nightfall trousers','Pleated skirt','Armoured boots','Black boots','Crimson boots','Wings','Hair','Cape','Gold choker','Crystal collar','Harley Quinn shorts','Evelynn skirt','Monster tee','Stage jacket','Rose headdress','Pointed hat','Ocean crown','Hibiscus clip','Ravena corset','Moon bodice','Lagoon halter','Coral frill top','Lagoon briefs','Hibiscus wrap','Beach shoes','Gothic train','Ponytail','Lace-ups','Stage boots','Pigtails','Twin tails','Arms','Moondust skirt','Garnet boots','Moon boots','Coral wraps','Domino mask','Studio knit','Leopard skirt','Studio arms','Silk hair','Chignon'];
  const dyed=new Map(),tex=new Map();
  function materialFor(ink){
    const dye=ink>>4;
    if(!dye)return ink;
    if(!dyes[dye])throw Error('Missing dye texture '+dye);
    if(!tex.has(dye)){
      doc.images.push({mimeType:'image/jpeg',bufferView:view(dyes[dye])});
      tex.set(dye,doc.textures.push({source:doc.images.length-1})-1);
    }
    if(!dyed.has(ink)){
      const mat=structuredClone(doc.materials[ink%16]);
      mat.name+=' · '+['','Complexion','Hair','Violet','Plum','Silver','Gold','Garnet','Lilac','Onyx'][dye];
      mat.pbrMetallicRoughness.baseColorTexture.index=tex.get(dye);
      dyed.set(ink,doc.materials.push(mat)-1);
    }
    return dyed.get(ink);
  }
  const rig=figure.skeleton;
  const v=figure.v,ix=figure.ranges,f=figure.all;
  const ca=Math.cos(spread),sa=Math.sin(spread),ext=1+2.85*spread;
  for(const [first,last] of figure.drawRanges){
    const id=names.findIndex((_,n)=>ix[n*2]===last);
    const pos=[],norm=[],uv=[],colour=[],morph=[],joints=[],weights=[];
    const batches=new Map();
    const shapes=id===0?Object.entries(figure.faceRig.shapes).map(([name,delta])=>({name,delta,pos:[],normal:[]})):[];
    const fitModel=id===46?figure.knit:figure;
    const adjustable=includeShape&&(id===46||id>=4&&id<=7);
    const lookup=new Int32Array((last-first)*2);lookup.fill(-1);
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    function add(index,secondary){
      const key=(index-first)*2+secondary;
      if(lookup[key]>=0)return lookup[key];
      const k=index*13;
      let x=v[k],y=v[k+1],z=v[k+2],nx=v[k+3],ny=v[k+4],nz=v[k+5];
      if(id===0){
        const neutral=figure.faceRig.rest;
        x=neutral[k];y=neutral[k+1];z=neutral[k+2];
        nx=neutral[k+3];ny=neutral[k+4];nz=neutral[k+5];
        for(const target of shapes){
          const m=index*3,v=target.delta.position,n=target.delta.normal;
          target.pos.push(.0011*v[m],-.0011*v[m+1],.0011*v[m+2]);
          target.normal.push(n[m],-n[m+1],n[m+2]);
        }
      }
      const side=v[k+12];
      if(side){
        const u=x-side*72,b=y-664;
        x=side*72+u*ca*ext+side*sa*b;
        y=664+b*ca-side*sa*u;
        const den=ca*ca*ext+sa*sa;
        [nx,ny]=[(ca*nx+side*sa*ny)/den,(ca*ext*ny-side*sa*nx)/den];
      }
      const l=Math.hypot(nx,ny,nz)||1;
      const i=pos.length/3;
      const p=[x*.0011,(1904-y)*.0011,z*.0011];
      if(adjustable){
        const m=(index-fitModel.upperStart)*3,d=fitModel.fitDelta;
        morph.push(.0011*d[m],-.0011*d[m+1],.0011*d[m+2]);
      }
      for(let a=index*4;a<index*4+4;a++){
        joints.push(rig.weights[a]?rig.joints[a]:0);weights.push(rig.weights[a]);
      }
      if(figure.face==='Sienna'||figure.face==='Elise'){
        const shadow=figure.occlusion[index];
        const weight=figure.surface[index]===4?.58:figure.surface[index]===7?.81:.67;
        const c=255-Math.round(shadow*weight);
        colour.push(c,c,c,255);
      }
      pos.push(...p);norm.push(nx/l,-ny/l,nz/l);
      uv.push(v[k+6+secondary*2]/3648,v[k+7+secondary*2]/4096);
      for(let j=0;j<3;j++){min[j]=Math.min(min[j],p[j]);max[j]=Math.max(max[j],p[j])}
      return lookup[key]=i;
    }
    function blend(i){
      const m=v[13*i+11],t=v[13*i+10];
      if(m===4||m===6)return 0;
      if(m===7)return 1-t;
      return t;
    }
    for(let i=id?ix[2*id-1]:0;i<(id===49&&figure.sleekEnd?figure.sleekEnd:id===0&&figure.face==="Classic"?figure.classic.f.length:ix[2*id+1]);i+=3){
      const a=f[i],b=f[i+1],c=f[i+2];
      const alt=Number(blend(a)+blend(b)+blend(c)>1.5);
      const surface=materialFor(figure.ink[a]);
      if(!batches.has(surface))batches.set(surface,[]);
      batches.get(surface).push(add(a,alt),add(c,alt),add(b,alt));
    }
    const positions=new Float32Array(pos);
    for(let j=0;j<3;j++){min[j]=Math.fround(min[j]);max[j]=Math.fround(max[j])}
    const attributes={POSITION:accessor(positions,'VEC3',3,{min,max}),NORMAL:accessor(new Float32Array(norm),'VEC3',3),TEXCOORD_0:accessor(new Float32Array(uv),'VEC2',2)};
    if(colour.length)attributes.COLOR_0=accessor(new Uint8Array(colour),'VEC4',4,{normalized:true});
    attributes.JOINTS_0=accessor(new Uint8Array(joints),'VEC4',4);
    attributes.WEIGHTS_0=accessor(new Float32Array(weights),'VEC4',4);
    const name=id===49&&figure.sleekEnd?'Sleek hair':names[id],mesh=doc.meshes.length;
    doc.scenes[0].nodes.push(mesh);
    doc.nodes.push({mesh,name,skin:0});
    const primitive={attributes};
    const item={name};
    if(adjustable){
      const offsets=new Float32Array(morph);
      const min=[0,0,0],max=[0,0,0];
      offsets.forEach((x,i)=>{const k=i%3;min[k]=Math.min(x,min[k]);max[k]=Math.max(x,max[k])});
      primitive.targets=[{POSITION:accessor(offsets,'VEC3',3,{min,max})}];
      item.weights=[0];item.extras={targetNames:['Bust size']};
    }
    if(shapes.length){
      primitive.targets=shapes.map(shape=>{
        const p=new Float32Array(shape.pos),min=[0,0,0],max=[0,0,0];
        p.forEach((x,i)=>{const j=i%3;min[j]=Math.min(min[j],x);max[j]=Math.max(max[j],x)});
        return {POSITION:accessor(p,'VEC3',3,{min,max}),NORMAL:accessor(new Float32Array(shape.normal),'VEC3',3)};
      });
      item.weights=shapes.map(s=>s.name==='jawOpen'?figure.faceRig.jaw:s.name===figure.expression?figure.strength:0);
      item.extras={targetNames:shapes.map(s=>s.name)};
    }
    item.primitives=Array.from(batches,([material,triangleList])=>({
      ...primitive,material,indices:accessor(new Uint32Array(triangleList),'SCALAR',1)}));
    doc.meshes.push(item);
  }
  // Coordinate reflection (Y down to Y up) acts on both the local
  // quaternions and inverse bind transforms. Units in GLB are metres.
  const firstBone=doc.nodes.length;
  const bind=[],joints=[];
  const quat=b=>[-b.q[0],b.q[1],-b.q[2],b.q[3]];
  const translation=(b,s=b.shift)=>{
    const p=rig.bones[b.parent]||{x:0,y:1904,z:0};
    return [(b.x+s[0]-p.x)*.0011,(p.y-b.y-s[1])*.0011,(b.z+s[2]-p.z)*.0011];
  };
  rig.bones.forEach((b,i)=>{
    const node={name:b.name,translation:translation(b),rotation:quat(b)};
    doc.nodes.push(node);joints.push(firstBone+i);
    if(b.parent<0)doc.scenes[0].nodes.push(firstBone+i);
    else(doc.nodes[firstBone+b.parent].children??=[]).push(firstBone+i);
    bind.push(1,0,0,0,0,1,0,0,0,0,1,0,-b.x*.0011,(b.y-1904)*.0011,-b.z*.0011,1);
  });
  doc.skins=[{name:'Vespera Rig',skeleton:firstBone,joints,inverseBindMatrices:accessor(new Float32Array(bind),'MAT4',16)}];
  if(figure.playing||includeShape){
    // Pre-roll eliminates start-up transients. Bake the physically driven
    // guides into a seamless animation readable without custom extensions.
    const copy=new rig.constructor();
    copy.settings={...rig.settings};copy.wind=rig.wind;copy.reset();
    const fps=24,count=8*fps;
    for(let i=0;i<count*2;i++)copy.advance(1/fps,true);
    const times=Float32Array.from({length:count+1},(_,i)=>i/fps);
    const channels=[],samplers=[],tracks=copy.bones.map(()=>[]),hips=[];
    for(let i=0;i<count;i++){
      copy.bones.forEach((b,k)=>tracks[k].push(...quat(b)));
      hips.push(...translation(copy.bones[copy.hip]));
      copy.advance(1/fps,true);
    }
    const input=accessor(times,'SCALAR',1,{min:[0],max:[8],clip:true});
    function track(i,path,data,size){
      if(data.every((x,j)=>Math.abs(x-data[j%size])<1e-7))return;
      data.push(...data.slice(0,size));
      const output=accessor(new Float32Array(data),'VEC'+size,size,{clip:true});
      channels.push({sampler:samplers.length,target:{node:firstBone+i,path}});
      samplers.push({input,output,interpolation:'LINEAR'});
    }
    tracks.forEach((data,i)=>track(i,'rotation',data,4));
    track(copy.hip,'translation',hips,3);
    const faceNode=doc.nodes.findIndex(n=>n.name==='Face');
    const morph=doc.meshes[doc.nodes[faceNode].mesh],blink=morph.extras.targetNames.indexOf('Blink');
    if(blink>=0){
      const samples=[];
      const names=morph.extras.targetNames,actions=figure.faceRig.constructor;
      for(let i=0;i<=count;i++){
        const [key,gain]=actions.performance(figure.expression,figure.strength,i/fps);
        samples.push(...names.map((name,k)=>k===blink?actions.lids(i/fps):name==='jawOpen'?figure.faceRig.jaw:name===key?gain:0));
      }
      const output=accessor(new Float32Array(samples),'SCALAR',1,{clip:true});
      channels.push({sampler:samplers.length,target:{node:faceNode,path:'weights'}});
      samplers.push({input,output,interpolation:'LINEAR'});
    }
    doc.animations=[{name:'Vespera • Breeze',samplers,channels}];
  }
  doc.scenes[0].extras={face:figure.face,wig:figure.wig,bustShape:figure.shape,hair:figure.hair,skin:figure.skin,outfit:selection,zipper:figure.zip,mask:figure.mask,bustSize:figure.bust,expression:figure.expression,strength:figure.strength,wind:rig.wind,cape:figure.cape,pose:rig.settings};
  doc.buffers[0].byteLength=length;
  const json=encoder.encode(JSON.stringify(doc)),jl=(json.length+3)&~3;
  const file=new Uint8Array(28+jl+length);
  new Uint32Array(file.buffer,0,5).set([0x46546c67,2,file.length,jl,0x4e4f534a]);
  file.fill(32,20,20+jl);file.set(json,20);
  new Uint32Array(file.buffer,20+jl,2).set([length,0x004e4942]);
  let at=28+jl;
  for(const data of bytes){file.set(data,at);at+=(data.byteLength+3)&~3}
  return file;
}
if(typeof module!=='undefined')module.exports=glb;

