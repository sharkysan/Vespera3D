// Bake the current expression into one portable GLB. All eight objects stay separate.
function glb(o,texture,horns=true){
 const j={asset:{version:'2.0',generator:'Vespera Portrait Studio 3.3'},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],images:[],textures:[{source:0}],buffers:[{}]};
 const chunks=[];let length=0;
 function append(bytes){
   const id=j.bufferViews.push({buffer:0,byteOffset:length,byteLength:bytes.byteLength})-1;
   chunks.push(bytes);length+=bytes.byteLength;
   if(length%4){const pad=4-length%4;chunks.push(new Uint8Array(pad));length+=pad}
   return id;
 }
 function attr(data,size,bounds=false){
  const a={bufferView:append(data),componentType:data instanceof Float32Array?5126:5125,count:data.length/size,type:['','SCALAR','VEC2','VEC3','VEC4'][size]};
  if(bounds){a.min=[1e3,1e3,1e3];a.max=[-1e3,-1e3,-1e3];
    for(let i=0;i<data.length;i++){let k=i%3;a.min[k]=Math.min(a.min[k],data[i]);a.max[k]=Math.max(a.max[k],data[i])}}
  return j.accessors.push(a)-1;
 }
 j.images.push({bufferView:append(texture),mimeType:'image/jpeg'});
 let first=0;
 for(let [name,start,count,ni] of o.groups){
   if(!horns&&name==='Horns')continue;
   const f=o.index.slice(first,first+ni);first+=ni;
   for(let i=0;i<ni;i++)f[i]-=start;
   // Never interpolate a triangle from the facial UV island across the eye
   // and hair atlas to the plain white swatch. Duplicate just the seam.
   const extra=[],seam=new Map();
   const onFace=i=>o.finish[2*(start+i)]===0 && o.uv[3*(start+i)+2]>.42;
   if(name==='Figure'){
     for(let t=0;t<f.length;t+=3){
       const sum=+onFace(f[t]) + +onFace(f[t+1]) + +onFace(f[t+2]);
       if(sum===0||sum===3)continue;
       for(let q=t;q<t+3;q++){
         const src=f[q];
         if(!onFace(src))continue;
         if(!seam.has(src)){seam.set(src,count+extra.length);extra.push(src)}
         f[q]=seam.get(src);
       }
     }
   }
   const size=count+extra.length;
   const p=new Float32Array(3*size),n=p.slice(),colors=p.slice(),uv=new Float32Array(2*size);
   for(let i=0;i<size;i++){
     const src=i<count?i:extra[i-count];
     const a=(src+start)*3,k=o.finish[(src+start)*2],occ=o.finish[2*(start+src)+1],face=i<count&&onFace(src),iris=k===1,hair=k===2;
     const sample=face||iris||hair||k===7;
     uv[2*i]=sample?o.uv[a]/2560:.88;uv[2*i+1]=sample?o.uv[a+1]/1536:.815;
     const len=Math.hypot(o.normal[a],o.normal[a+1],o.normal[a+2]);
     for(let q=0;q<3;q++){
       p[i*3+q]=o.xyz[a+q]/1000;
       n[i*3+q]=len<.0001?(q===1?1:0):o.normal[a+q]/len;
       let color=(face||iris||k===7?1:o.rgb[a+q]/255*(hair?1.32:1.03))*(1-.47*occ);
       colors[i*3+q]=Math.min(1,color<=.04045?color/12.92:((color+.055)/1.055)**2.4);
     }
   }
   let gold=name==='Collar'||name==='Passementerie';
   const material=j.materials.push({name,doubleSided:true,pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:gold?.53:0,roughnessFactor:irisRough(name)}})-1;
   const attributes={POSITION:attr(p,3,true),NORMAL:attr(n,3),COLOR_0:attr(colors,3),TEXCOORD_0:attr(uv,2)};
   const mesh=j.meshes.push({name,primitives:[{material,attributes,indices:attr(f,1)}]})-1;
   j.scenes[0].nodes.push(j.nodes.push({mesh,name})-1);
 }
 function irisRough(name){return ({Eyes:.23,Collar:.37,Hair:.54,Passementerie:.38,Horns:.55})[name]||.67}
 j.buffers[0].byteLength=length;
 const txt=new TextEncoder().encode(JSON.stringify(j));const pad=(4-txt.byteLength%4)%4;
 const len=28+txt.byteLength+pad+length;
 return new Blob([new Uint32Array([0x46546c67,2,len,txt.length+pad,0x4e4f534a]),txt,new Uint8Array(pad).fill(32),new Uint32Array([length,0x004e4942]),...chunks],{type:'model/gltf-binary'});
}
if(typeof module!=='undefined')module.exports=glb;
