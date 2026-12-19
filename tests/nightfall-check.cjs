// Test the refitted mask, waist-length zip and standalone costume assets.
const {create}=require('./dress.cjs');
const {createCanvas}=require('@napi-rs/canvas');
const glb=require('../wardrobe/export.js'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {model:m}=await create(),ix=m.ranges;
 assert.deepEqual(modulesBySlot.map(row=>row.slice(0,9)),[
   [1,2,3,17,18,23,24,25,26],[4,5,6,21,22,27,28,29,30],
   [8,9,10,19,20,34,41,31,32],[11,12,13,36,37,42,43,33,44]]);
 assert.deepEqual(modulesBySlot.map(row=>new Set(row).size),[9,10,10,9]);
 for(const face of ['Portrait','Classic']){
   m.setFace(face);m.mask=true;m.wear(1);
   const masked=m.faces.length;
   m.mask=false;m.wear(1);
   assert.equal(masked-m.faces.length,ix[91]-ix[89]);
   m.mask=true;m.wear(1);
   for(const name of ['Smile','Smirk','Surprise']){
     m.express(name,.95);
     assert(m.v.subarray(0,13*ix[0]).every(Number.isFinite));
   }
 }
 m.setFace('Classic');m.express('Smile',.42);m.setWig('Spiral');
 const jpeg=m.image.toBuffer('image/jpeg',96);
 const closed=m.v.slice(m.rigStart,m.rigEnd);
 const screw=m.original.findIndex((v,j)=>j%13===12&&v===3)-12;
 assert(screw>=0);
 for(const t of [.01,.25,.53,.75,1,.75,0,1]){
   m.unzip(t);
   assert(m.v.subarray(m.rigStart,m.rigEnd).every(Number.isFinite));
   assert(Math.abs(m.v[m.rigStart+screw+1]-closed[screw+1]-333*t)<.001);
   if(!t)for(let k=0;k<closed.length;k+=13)for(let c=0;c<3;c++)assert.equal(m.v[m.rigStart+k+c],closed[k+c]);
 }
 for(const [i,cut,name] of [[1,'Spiral','Domino mask'],[3,'Pigtails','Monster tee'],[4,'Siren','Stage jacket']]){
   m.wear(i);
   assert.equal(m.wig,cut);
   m.unzip(i===1?1:0);
   const file=Buffer.from(glb(m,jpeg,[i,i,i,i],.11,false,await bakeDyes(m,createCanvas)));
   const doc=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
   assert.equal(doc.scenes[0].extras.zipper,i===1?1:0);
   assert(doc.meshes.some(o=>o.name===name));
   assert(doc.meshes.every(o=>o.name));
   if(i===1&&process.argv[2])fs.writeFileSync(process.argv[2],file);
   console.log(collections[i],cut,file.length);
 }
 m.wear(2);assert.equal(m.wig,'Spiral');
 console.log('Nightfall and costume checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
