const {create,decode}=require('./dress.cjs'),fs=require('node:fs'),assert=require('node:assert/strict');
const glb=require('../wardrobe/export.js'),{createCanvas}=require('@napi-rs/canvas');
(async()=>{
 const src=fs.readFileSync('dist/index.html','utf8');
 for(let [,js] of src.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(js);
 const unpack=new Function(src.slice(src.indexOf('async function embeddedMesh'),src.lastIndexOf('</script>'))+';return embeddedMesh;')();
 for(const flag of [false,true])assert(Buffer.from(await unpack(flag)).equals(Buffer.from(decode(flag?'classic':'studio',flag))));
 const {model:m,render}=await create(),ix=m.ranges;
 let a=0,b=0;
 for(let id=0;id<m.rig.groups;id++){
   const n=ix[id*2],end=ix[id*2+1];
   for(let i=b;i<end;i++)if(m.faces[i]<a||m.faces[i]>=n)throw Error('index range '+id);
   a=n;b=end;
 }
 assert.equal(a,m.n);assert.equal(b,m.faces.length);
 const base=m.v.slice();
 for(const name of ['Classic','Portrait']){
   m.setFace(name);m.wear(2);
   for(const e of Object.keys(m.faceRig.shapes)){
     m.express(e,.7);assert(m.v.every(Number.isFinite));
   }
   m.express('Neutral');
   for(const p of Object.keys(m.skeleton.constructor.poses)){
     m.skeleton.settings={...m.skeleton.constructor.poses[p]};m.skeleton.reset();m.skeleton.advance(.1,true);
     assert(m.skeleton.palette.every(Number.isFinite));
   }
 }
 assert.deepEqual(m.v,base);
 for(let t of [0,.3,1,0])for(let s of [0,100,50]){
  m.setBust(s);m.unzip(t);assert(m.v.every(Number.isFinite));
 }
 for(let h=-1;h<5;h++)for(let j=0;j<5;j++)for(let w=0;w<3;w++){
  const parts=[h,j,(h+j+1)%5,(j+2)%5];
  m.cape=!!(j%2);m.equip(parts,w);
  assert.equal(m.drawRanges.length,6+(h>=0)+(w>0)+Number(m.cape)+(j>=3&&j<=6)+(parts[2]===4)+(h===1&&m.mask));
 }
 m.setFace('Classic');m.skin='#b57450';m.hair='#844d91';m.palette.set(dyePalette(m.skin,m.hair));
 m.cape=true;m.playing=true;m.setBust(82);m.unzip(1);m.express('Smile',.72);
 const look=[3,1,4,3];
 m.equip(look,2);
 const jpeg=m.image.toBuffer('image/jpeg',96);
 const dyes=await bakeDyes(m,createCanvas);
 const file=Buffer.from(glb(m,jpeg,look,.45,false,dyes));
 assert.equal(file.toString('ascii',0,4),'glTF');assert.equal(file.readUInt32LE(8),file.length);
 const doc=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
 assert.equal(doc.scenes[0].extras.face,'Classic');
 assert.equal(doc.scenes[0].extras.hair,m.hair);assert.equal(doc.scenes[0].extras.bustSize,82);
 assert.equal(doc.scenes[0].extras.zipper,1);
 assert.equal(doc.animations.length,1);
 assert.equal(doc.images.length,Object.keys(dyes).length+1);
 for(let mesh of doc.meshes)for(let p of mesh.primitives)assert(doc.materials[p.material]);
 console.log(doc.meshes.map(x=>x.name),doc.images.length,'images',file.length,'bytes');
 const m2=Buffer.from(glb(m,jpeg,look,.45,false,dyes));assert.equal(m2.length,file.length);
 console.log('Wardrobe checks passed');
})().catch(e=>{console.error(e.name,e.message?.slice(0,400),e.stack?.slice(-380));process.exitCode=1});
