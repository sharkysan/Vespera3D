const fs=require('node:fs'),assert=require('node:assert/strict');
const {create}=require('./dress.cjs'),glb=require('../wardrobe/export.js');
const {createCanvas}=require('@napi-rs/canvas');
(async()=>{
  const {model:m}=await create(true);
  const look=[-1,9,9,1];
  m.setFace('Elise');m.setWig('Silk');m.equip(look,0);
  const rig=m.skeleton;
  const signature=()=>Buffer.from(m.v.slice(13*m.ranges[96],13*m.ranges[98]).buffer);
  const initial=signature();
  assert.equal(m.runwayActive,true);
  const body=()=>Buffer.from(m.v.slice(m.ranges[90]*13,m.ranges[96]*13).buffer);
  const first=body();
  for(const name of Object.keys(rig.constructor.poses)){
    rig.settings={...rig.constructor.poses[name]};rig.reset();
    rig.advance(1/24,true);
    assert(rig.palette.every(Number.isFinite),name);
  }
  rig.settings={...rig.constructor.poses.Rest};rig.reset();
  assert(m.v.every(Number.isFinite));
  for(let i=m.ranges[96];i<m.ranges[98];i++){
    const w=rig.weights.subarray(4*i,4*i+4);
    assert(w.every(x=>x>=0&&x<=1)&&Math.abs(w.reduce((a,b)=>a+b,0)-1)<1e-5);
  }
  for(let i=m.ranges[97];i<m.sleekEnd;i++)assert(m.all[i]>=m.ranges[96]&&m.all[i]<m.ranges[98]);
  for(const face of ['Classic','Portrait','Multiview','Sienna','Elise']){
    m.setFace(face);m.equip(look,0);
    for(let i=0;i<192;i++){
      rig.advance(1/24,true);m.animateEyes(i/24);
      assert(rig.palette.every(Number.isFinite));
      if(i===49)assert(m.closed>.8);
    }
    m.animateEyes(0);rig.reset();
  }
  assert(signature().equals(initial),'Reversible hair change');
  for(const i of [0,1,2,3,4,5,6,7,8]){
    m.wear(i);assert(!m.runwayActive);
    if(i===1){m.unzip(.86);m.mask=false;m.wear(1);m.unzip(0);m.mask=true}
  }
  assert.equal(m.wig,'Silk');m.equip(look,0);
  assert(body().equals(first),'Body must survive a wardrobe and head change');
  const illumination=require('../wardrobe/humanoit.js').map();
  assert.equal(illumination.length,129*65*4);
  assert.equal(illumination[0],128);
  assert(illumination.some(x=>x>130));
  const rest=m.v.slice(0,13*m.ranges[0]);
  assert(m.faceRig.shapes.jawOpen);
  m.setJaw(1);
  assert(m.v[13*20014+1]-rest[13*20014+1]>3);
  m.express('Smile',.8);m.animateEyes(2.06);
  assert(m.closed>.96 && m.v.every(Number.isFinite));
  m.animateEyes(0);m.express('Neutral',0);m.setJaw(0);
  assert.deepEqual(m.v.slice(0,rest.length),rest);
  m.playing=true;
  const dyes=await bakeDyes(m,createCanvas);
  const file=Buffer.from(glb(m,m.image.toBuffer('image/jpeg',96),look,.11,true,dyes));
  const doc=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
  assert.equal(file.readUInt32LE(8),file.length);
  for(const name of ['Face','Sleek hair','Studio knit','Studio arms','Leopard skirt','Black boots'])assert(doc.meshes.some(mesh=>mesh.name===name));
  assert(doc.meshes.find(v=>v.name==='Face').extras.targetNames.includes('jawOpen'));
  assert.equal(doc.scenes[0].extras.wig,'Silk');
  assert.equal(doc.scenes[0].extras.face,'Elise');
  assert(m.occlusion.some(n=>n>0));
  assert(doc.meshes.every(mesh=>mesh.primitives.every(p=>p.attributes.COLOR_0!=null)));
  assert(doc.animations[0].channels.some(k=>k.target.path==='weights'));
  const triangles=doc.meshes.flatMap(m=>m.primitives).reduce((sum,p)=>sum+doc.accessors[p.indices].count/3,0);
  if(process.argv[2])fs.writeFileSync(process.argv[2],file);
  console.log('Studio portrait',triangles,'triangles,',doc.animations[0].channels.length,'tracks,',file.length,'bytes.');
})().catch(e=>{console.error(e.stack.slice(0,400));process.exitCode=1});
