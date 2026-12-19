const {create}=require('./dress.cjs'),fs=require('node:fs'),assert=require('node:assert/strict');
const glb=require('../wardrobe/export.js');
(async()=>{
 const {model:m}=await create(),parts=[-1,9,9,1];
 const verify=()=>{
   assert(m.faces.every(i=>i<m.n));assert(m.v.every(Number.isFinite));
   assert(m.drawRanges.every(([a,b])=>a<b&&b<=m.n));
 };
 m.equip(parts,0);verify();
 assert.equal(m.wig,'Silk');
 const first=m.ranges[96],last=m.ranges[98];
 assert.equal(last,m.n);
 const baseline=m.faces.slice();
 for (const cut of ['Waves','Bob','Asymmetric','Ponytail','Cascade','Spiral','Pigtails','Siren','Silk']){
   m.setWig(cut);verify();
   assert.equal(m.faces.some(i=>i>=first),cut==='Silk');
 }
 assert.deepEqual(m.faces,baseline);
 assert(m.ink.subarray(first,last).every(k=>k===4));
 m.hair='#a43c40';m.equip(parts,0);
 assert(m.ink.subarray(first,last).every(k=>k===36));
 m.hair=null;m.equip(parts,0);
 assert(m.v.every(Number.isFinite));
 // Both casts return to their rest positions after a full idle cycle.
 for (const face of ['Classic','Portrait']){
   m.setFace(face);m.equip(parts,0);
   const mesh=m.v.slice(0,m.ranges[0]*13);
   m.animateEyes(2);assert(m.closed>.1);
   m.animateEyes(8);assert.equal(m.closed,0);
   const delta=m.v.subarray(0,mesh.length);
   assert(delta.every((v,i)=>Math.abs(v-mesh[i])<1.e-4));
 }
 const snapshot=m.v.slice(m.knit.upperStart*13,m.knit.upperEnd*13);
 for (const shape in m.constructor.shapes)for(const amount of [0,100]){
   m.setBust(amount,shape);
   assert.notDeepEqual(m.v.subarray(m.knit.upperStart*13,m.knit.upperEnd*13),snapshot);
   assert(m.v.subarray(m.knit.upperStart*13,m.knit.upperEnd*13).every(Number.isFinite));
 }
 m.setBust(50,'Teardrop');
 assert.deepEqual(m.v.subarray(m.knit.upperStart*13,m.knit.upperEnd*13),snapshot);
 for(let i=0;i<9;i++){
   for(let outfit of [[i,i,9,i],[i,9,i,i]]){
     m.equip(outfit,0);verify();
   }
 }
 m.equip(parts,0);
 const rig=m.skeleton;
 for(let j=0;j<192;j++){
   rig.advance(1/24,true);m.animateEyes(rig.time);
   assert(rig.palette.every(Number.isFinite));assert(m.closed>=0&&m.closed<=1);
 }
 m.animateEyes(0);m.express('Smile',.24);m.playing=true;
 const file=Buffer.from(glb(m,m.image.toBuffer('image/jpeg',96),parts,.11,true));
 assert.equal(file.readUInt32LE(8),file.length);
 const doc=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
 const names=doc.meshes.map(m=>m.name);
 for (const name of ['Face','Silk hair','Studio knit','Studio arms','Leopard skirt','Black boots'])assert(names.includes(name));
 assert.deepEqual(doc.meshes.find(m=>m.name==='Studio knit').extras.targetNames,['Bust size']);
 assert(doc.animations[0].channels.some(c=>c.target.path==='weights'));
 const channel=doc.animations[0].channels.find(c=>c.target.path==='weights');
 const sampler=doc.animations[0].samplers[channel.sampler];
 const weight=doc.accessors[sampler.output],view=doc.bufferViews[weight.bufferView];
 const raw=new Float32Array(file.buffer,file.byteOffset+28+file.readUInt32LE(12)+view.byteOffset+(weight.byteOffset||0),weight.count);
 const targets=doc.meshes[0].extras.targetNames;
 for(const id of ['Smile','Blink']){
   const values=raw.filter((v,k)=>k%targets.length===targets.indexOf(id));
   assert(Math.max(...values)>Math.min(...values));
   assert.equal(values.at(-1),values[0]);
 }
 assert(doc.meshes.every(m=>m.primitives.every(p=>doc.accessors[p.indices].count>0)));
 if(process.argv[2])fs.writeFileSync(process.argv[2],file);
 console.log('Studio checks passed',file.length);
})().catch(e=>{console.error(e.message.slice(0,200),e.stack?.slice(-400));process.exitCode=1});
