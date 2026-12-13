const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),{createCanvas,loadImage}=require('@napi-rs/canvas');
Object.assign(global,require('../src/core.js'));
const glb=require('../src/export.js'),render=require('../src/software.js');
(async()=>{
 const data=fs.readFileSync('cache/study.dat'),html=fs.readFileSync('dist/index.html','utf8');
 assert.deepEqual(data,zlib.gunzipSync(Buffer.from(html.match(/atob\('([^']+)'\)/)[1],'base64')));
 const o=read(Uint8Array.from(data).buffer);
 const tex=createCanvas(1,1),pixels=atlas(tex,await loadImage('art/visage.jpg'));
 assert.equal(o.groups.length,8);
 assert.equal(o.index.length,o.groups.reduce((a,v)=>a+v[3],0));
 assert(o.xyz.every(Number.isFinite)&&o.normal.every(Number.isFinite));
 for(const [smile,gaze,brow] of [[1,1,1],[-1,-1,-1],[0,0,0]]){
  expression(o,smile,gaze,brow);
  assert(o.xyz.every(Number.isFinite)&&o.uv.every(Number.isFinite));
  if(smile)assert(o.xyz.some((v,i)=>Math.abs(o.rest[i]-v)>2));
  else assert.deepEqual(o.xyz,o.rest);
 }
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
     assert(new Uint32Array(raw.buffer,raw.byteOffset+off,i.count).every(k=>k<v.count));
   }
   if(horns)fs.writeFileSync('cache/Vespera-3.glb',raw);
 }
 const strip=createCanvas(1800,720),bg=strip.getContext('2d');
 for(const [i,angle] of [0,.75,1.58].entries()){
   const width=1200,height=1440,cv=createCanvas(width,height),c=cv.getContext('2d'),im=c.createImageData(width,height);
   let time=Date.now();
   render(o,{width,height,angle,tilt:0,span:523,center:1440,pivot:46,light:0,horns:true},pixels,im.data);
   assert(im.data.some((v,i)=>i%4===3&&v===255));
   c.putImageData(im,0,0);c.globalCompositeOperation='destination-over';
   let grad=c.createRadialGradient(600,520,0,600,520,1150);
   grad.addColorStop(0,'#f7f2ed');grad.addColorStop(.45,'#dbd4cc');grad.addColorStop(1,'#ada298');
   c.fillStyle=grad;c.fillRect(0,0,width,height);
   bg.drawImage(cv,600*i,0,600,720);
   console.log('Rendered view',i,'in',Date.now()-time,'ms');
 }
 fs.writeFileSync('cache/Portrait.jpg',strip.toBuffer('image/jpeg',92));
 console.log('Verified embedded geometry, facial controls, camera views and both GLB configurations',o.N,'vertices',o.index.length/3,'triangles');
})().catch(e=>{console.error(e);process.exit(1)});
