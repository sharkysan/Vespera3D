const {create}=require('./dress.cjs'),fs=require('node:fs'),assert=require('node:assert/strict');
const glb=require('../wardrobe/export.js'),{createCanvas}=require('@napi-rs/canvas');
const scene=[-1,9,9,1];
(async()=>{
 const {model:m}=await create(true),rig=m.skeleton;
 const poseNames=Object.keys(rig.constructor.poses);
 m.equip(scene,0);
 assert.equal(m.face,'Multiview');assert.equal(m.wig,'Chignon');
 const initial=m.v.slice(0,m.ranges[0]*13),maskStart=m.ranges[88]*13;
 const mask=m.v.slice(maskStart,m.ranges[90]*13);
 const bun=m.v.slice(m.ranges[98]*13);
 assert.equal(m.multiview.f.length,94964*3);
 assert(m.multiview.f.every(x=>x<m.multiview.m.length));
 assert.equal(m.faceRig.eyes.length,6320);
 const px=()=>m.image.getContext('2d').getImageData(38,3331,1286,698).data;
 const chart=px();
 for(const key of ['Classic','Portrait','Multiview']){
   m.setFace(key);m.equip(scene,0);
   if(key!=='Multiview'){
     assert(!Buffer.from(px()).equals(Buffer.from(chart)));
     assert(!Buffer.from(m.v.slice(m.ranges[98]*13).buffer).equals(Buffer.from(bun.buffer)));
   }
   for(const e of Object.keys(m.faceRig.shapes)){
     m.express(e,.68);assert(m.v.subarray(0,13*m.ranges[0]).every(Number.isFinite));
   }
   m.express('Neutral');
 }
 assert.deepEqual(m.v.subarray(0,initial.length),initial);
 assert.deepEqual(m.v.subarray(maskStart,maskStart+mask.length),mask);
 assert.deepEqual(m.v.subarray(m.ranges[98]*13),bun);
 assert.deepEqual(px(),chart);
 for(let i=0;i<9;i++){
   m.wear(i);
   assert(m.faces.every(x=>x<m.n));
   assert(m.drawRanges.every(([a,b])=>a<b&&b<=m.n));
   if(i===1){
     for(const t of [0,.45,1,0]){m.unzip(t);assert.equal(m.zip,t)}
     const count=m.faces.length;
     m.mask=false;m.equip([1,1,1,1],0);assert(m.faces.length<count);m.mask=true;
   }
 }
 assert.equal(m.wig,'Chignon');
 m.equip(scene,0);
 for(const cut of ['Waves','Bob','Asymmetric','Ponytail','Cascade','Spiral','Pigtails','Siren','Silk','Chignon']){
   m.setWig(cut);assert.equal(m.faces.some(x=>x>=m.ranges[98]),cut==='Chignon');
 }
 for(const shape of Object.keys(m.constructor.shapes)){
   for(const size of [0,100,50])m.setBust(size,shape);
   assert(m.v.subarray(13*m.ranges[90],13*m.ranges[92]).every(Number.isFinite));
 }
 m.setBust(50,'Teardrop');
 for(const name of poseNames){
   rig.settings={...rig.constructor.poses[name]};rig.reset();
   for(let i=0;i<8;i++)rig.advance(.04,true);
   assert(rig.palette.every(Number.isFinite));
 }
 rig.settings={...rig.constructor.poses.Rest};rig.reset();
 for(let i=0;i<=192;i++){
   rig.advance(1/24,true);m.animateEyes(i/24);
   if(i===49)assert(m.closed>.8);
 }
 m.animateEyes(0);rig.reset();assert(m.v.every(Number.isFinite));
 const file=async(playing=false)=>{
   m.playing=playing;
   const dyes=await bakeDyes(m,createCanvas);
   const data=Buffer.from(glb(m,m.image.toBuffer('image/jpeg',96),scene,.11,true,dyes));
   assert.equal(data.readUInt32LE(8),data.length);
   const doc=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
   assert.equal(doc.scenes[0].extras.face,'Multiview');
   assert.equal(doc.scenes[0].extras.wig,'Chignon');
   assert.equal(doc.meshes.find(k=>k.name==='Face').extras.targetNames.length,6);
   assert(doc.meshes.some(k=>k.name==='Chignon'));
   for(const mesh of doc.meshes)for(const p of mesh.primitives){
     assert(doc.accessors[p.indices].count>0);
     assert(doc.accessors[p.attributes.POSITION].min.every(Number.isFinite));
   }
   if(playing){
     assert(doc.animations[0].channels.some(k=>k.target.path==='weights'));
     assert(doc.animations[0].channels.some(k=>k.target.path==='rotation'));
   }
   console.log(playing?'Animated':'Posed',data.length,'bytes',doc.meshes.map(m=>m.name));
   return data;
 };
 m.skin='#b57450';m.hair='#c0562e';m.palette.set(dyePalette(m.skin,m.hair));m.equip(scene,0);
 assert.equal(m.ink[m.ranges[98]],36);await file();
 m.skin=null;m.hair=null;m.palette.set(dyePalette('#dea482','#201b20'));m.equip(scene,0);
 const output=await file(true);if(process.argv[2])fs.writeFileSync(process.argv[2],output);
 console.log('Multiview passed:',poseNames.length,'poses',m.bunFibres.length,'strands');
})().catch(e=>{console.error(e.stack.slice(0,500));process.exitCode=1});
