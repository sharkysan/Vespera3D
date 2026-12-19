const {create}=require('./dress.cjs'),fs=require('node:fs'),assert=require('node:assert/strict');
const {createCanvas}=require('@napi-rs/canvas'),glb=require('../wardrobe/export.js');
function unpack(file){
 const doc=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
 assert.equal(file.readUInt32LE(8),file.length);
 assert.ok(doc.asset.copyright.includes('USC Institute'));
 for(const mesh of doc.meshes)for(const p of mesh.primitives){
   assert.ok(mesh.name&&doc.materials[p.material]);
   assert.ok(doc.accessors[p.indices].count>0);
 }
 return doc;
}
(async()=>{
 const {model:m}=await create();
 assert.equal(collections.length,9);
 const positions=new Set();
 for(let cut of ['Waves','Bob','Asymmetric','Ponytail','Cascade','Spiral']){
    m.setWig(cut);m.wear(8);m.animateEyes(2.06);m.animateEyes(0);
    assert(m.v.every(Number.isFinite));
    positions.add(require('node:crypto').createHash('sha1').update(m.v.subarray(13*m.ranges[28],13*m.ranges[30])).digest('hex'));
 }
 assert.equal(positions.size,6);
 for(let shape of Object.keys(m.constructor.shapes)){
   for(let size of [0,50,100])m.setBust(size,shape);
   assert(m.v.every(Number.isFinite));assert.equal(m.swim.shape,shape);
 }
 for(let i=0;i<9;i++){
   m.wear(i);assert(m.faces.length>20000);
   for(let [a,b] of m.drawRanges)assert(b>a&&b<=m.n);
   m.equip([-1,i,(i+3)%9,(i+1)%9],1);
   assert.ok(m.faces.every(n=>n<m.n));
 }
 m.setWig('Ponytail');m.setFace('Classic');m.setBust(71,'Round');
 m.playing=true;m.hair='#884126';m.palette.set(dyePalette('#dea482',m.hair));m.equip([8,7,8,8],0);
 const atlas=m.image.toBuffer('image/jpeg',96);
 const data=Buffer.from(glb(m,atlas,[8,7,8,8],.11,false,await bakeDyes(m,createCanvas)));
 const doc=unpack(data);
 assert.equal(doc.scenes[0].extras.wig,'Ponytail');
 assert(doc.meshes.some(m=>m.name==='Ponytail'));
 assert(doc.animations[0].channels.some(ch=>ch.target.path==='weights'));
 console.log(doc.meshes.map(m=>m.name).join(' / '));
 if(process.argv[2]){
    const {model:defaultModel}=await create();defaultModel.wear(0);
    const file=Buffer.from(glb(defaultModel,atlas,[0,0,0,0],.11,true));
    const d=unpack(file);assert(d.meshes[0].extras.targetNames.includes('Blink'));fs.writeFileSync(process.argv[2],file);
    console.log('Default model',file.length,'bytes');
 }
 console.log('Collection checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
