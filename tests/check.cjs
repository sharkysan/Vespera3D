const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),{createCanvas,loadImage}=require('@napi-rs/canvas');
Object.assign(global,require('../src/core.js'));
const glb=require('../src/export.js'),render=require('../src/software.js');
(async()=>{
 const data=fs.readFileSync('cache/study.dat'),html=fs.readFileSync('dist/portrait.html','utf8');
 assert.deepEqual(data,zlib.gunzipSync(Buffer.from(html.match(/atob\('([^']+)'\)/)[1],'base64')));
 const o=read(Uint8Array.from(data).buffer);
 const tex=createCanvas(1,1),pixels=atlas(tex,await loadImage('cache/skin.jpg'));
 assert.equal(o.groups.length,8);
 assert.equal(o.index.length,o.groups.reduce((a,v)=>a+v[3],0));
 assert(o.xyz.every(Number.isFinite)&&o.normal.every(Number.isFinite));
 for(const [smile,gaze,brow] of [[1,1,1],[-1,-1,-1],[0,0,0]]){
  expression(o,smile,gaze,brow);
  assert(o.xyz.every(Number.isFinite)&&o.uv.every(Number.isFinite));
  if(smile)assert(o.xyz.some((v,i)=>Math.abs(o.rest[i]-v)>2));
  else assert.deepEqual(o.xyz,o.rest);
 }
 // Verify the eyes use the new portrait chart. Turning the gaze should
 // shift the iris centres together while leaving the skin anchored.
 const [,eyes,nEyes]=o.groups.find(g=>g[0]==='Eyes');
 for(const direction of [-1,1]){
   expression(o,0,direction,0);
   let left=0,right=0;
   for(let i=0;i<eyes+nEyes;i++){
     const j=i*3;
     if(i<eyes){assert.equal(o.uv[j],o.original[j]);continue}
     const [u,v]=o.uv.subarray(j,j+2);
     assert(u>0&&u<820&&v>1344&&v<1536);
     if(Math.abs(v-1441)<12&&Math.abs(o.original[j]-(o.rest[j]<0?172:648))<16){
       assert(Math.abs(o.original[j]-u-direction*22)<.001);
       if(o.rest[j]<0)left++;else right++;
     }
   }
   assert(left&&right);
 }
 expression(o,0,0,0);
 assert.deepEqual(o.uv,o.original);
 // Constrain both sides of the new head in millimetres. The bridge must
 // sit below the tip and the mouth must project ahead of the chin.
 for(const direction of [-1,1]){
   function depth(height){
     let max=-Infinity;
     for(let i=0;i<eyes;i++){
       const j=i*3,dx=o.rest[j]*direction;
       if(dx>=0&&dx<5&&Math.abs(o.rest[j+1]-height)<1.4)max=Math.max(max,o.rest[j+2]);
     }
     assert(Number.isFinite(max));
     return max;
   }
   assert(depth(1495)-depth(1534)>16);
   assert(depth(1470)-depth(1441)>4);
   assert(depth(1495)-depth(1470)>9);
 }
 for(let i=0;i<o.N;i++){
   const k=o.finish[2*i];
   if(k===7)assert(o.uv[i*3]>=2058&&o.uv[i*3]<2519&&o.uv[i*3+1]<465);
 }
 const rawNormals=o.normal.slice();
 const choose=i=>expression(o,...looks[i].sliders.map(n=>n/100),i);
 for(let i=0;i<looks.length;i++){
   choose(i);
   assert(o.xyz.every(Number.isFinite)&&o.normal.every(Number.isFinite));
   const pose=o.xyz.slice();
   assert(pose.some((v,j)=>Math.abs(o.rest[j]-v)>25));
   expression(o,-1,1,-1,i);
   choose(i);
   assert.deepEqual(o.xyz,pose);
 }
 expression(o,0,0,0);
 assert.deepEqual(o.xyz,o.rest);
 assert.deepEqual(o.normal,rawNormals);
 choose(0);
 const jpeg=tex.toBuffer('image/jpeg',97);
 for(const horns of [true,false]){
   const blob=glb(o,jpeg,horns),raw=Buffer.from(await blob.arrayBuffer());
   const length=raw.readUInt32LE(12);
   const j=JSON.parse(raw.subarray(20,20+length).toString());
   assert.equal(j.buffers[0].byteLength,raw.length-length-28);
   assert.equal(raw.readUInt32LE(8),raw.length);
   assert.equal(j.nodes.length,horns?8:7);
   assert.equal(j.nodes.some(v=>v.name==='Horns'),horns);
   for(const m of j.meshes){
     const pr=m.primitives[0],v=j.accessors[pr.attributes.POSITION],i=j.accessors[pr.indices],off=28+length+j.bufferViews[i.bufferView].byteOffset;
     const idx=new Uint32Array(raw.buffer,raw.byteOffset+off,i.count);
     assert(idx.every(k=>k<v.count));
     const readFloat=a=>new Float32Array(raw.buffer,raw.byteOffset+28+length+j.bufferViews[a.bufferView].byteOffset);
     const pos=readFloat(v),origin=o.groups.find(g=>g[0]===m.name)[1];
     for(let k=0;k<3;k++)assert(Math.abs(pos[k]-o.xyz[origin*3+k]/1000)<1e-6);
     if(m.name==='Figure'){
       const uv=readFloat(j.accessors[pr.attributes.TEXCOORD_0]);
       for(let t=0;t<idx.length;t+=3){
         const region=n=>uv[2*idx[t+n]]>.8;
         assert(region(0)===region(1)&&region(1)===region(2));
       }
     }
   }
   if(horns)fs.writeFileSync('cache/Vespera-3.3.glb',raw);
 }
 const strip=createCanvas(1800,720),bg=strip.getContext('2d');
 for(const [i,angle] of [.08,-.55,Math.PI/2].entries()){
   choose(i);
   const width=1200,height=1440,cv=createCanvas(width,height),c=cv.getContext('2d'),im=c.createImageData(width,height);
   let time=Date.now();
   render(o,{width,height,angle,tilt:i===2?0:.018,span:477,center:1454,pivot:57,light:0,horns:true},pixels,im.data);
   assert(im.data.some((v,i)=>i%4===3&&v===255));
   c.putImageData(im,0,0);c.globalCompositeOperation='destination-over';
   let grad=c.createRadialGradient(600,520,0,600,520,1150);
   grad.addColorStop(0,'#f7f2ed');grad.addColorStop(.45,'#dbd4cc');grad.addColorStop(1,'#ada298');
   c.fillStyle=grad;c.fillRect(0,0,width,height);
   bg.drawImage(cv,600*i,0,600,720);
   console.log('Rendered view',i,'in',Date.now()-time,'ms');
 }
 fs.writeFileSync('cache/Portrait.jpg',strip.toBuffer('image/jpeg',92));
 console.log('Verified embedded geometry, presets, UV seams, facial controls, camera views and both GLB configurations',o.N,'vertices',o.index.length/3,'triangles');
})().catch(e=>{console.error(e);process.exit(1)});
