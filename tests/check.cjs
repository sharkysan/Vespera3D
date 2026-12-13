'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const Figure=require('../src/viewer/render.js'),glb=require('../src/viewer/export.js');
const html=fs.readFileSync('dist/index.html','utf8');
const read=name=>fs.readFileSync('src/viewer/'+name);
async function test(){
  for(const [,source] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(source);
  const code=html.slice(html.indexOf('async function embeddedMesh()'),html.lastIndexOf('</script>'));
  const decode=new Function(code+';return embeddedMesh()');
  assert(!html.includes("fetch('vespera.bin')"));
  assert(html.includes('Atelier3D')&&html.includes('data:image/png;base64,'));
  const images=[...html.matchAll(/data:image\/jpeg;base64,([^']+)/g)];
  assert.equal(images.length,6);
  for(const [i,k] of ['atelier','visage','profile','night','solar','brocade'].entries())
    assert(read(k+'.jpg').equals(Buffer.from(images[i][1],'base64')));
  const data=await decode();
  assert(read('vespera.bin').equals(Buffer.from(data)));
  const model=new Figure(data,null,JSON.parse(read('rig.json')));
  const ix=model.ranges;
  let first=0,base=0;
  for(let i=0;i<17;i++){
    const stop=ix[2*i],end=ix[2*i+1];
    assert(stop>first&&end>base&&(end-base)%3===0);
    for(const k of model.faces.subarray(base,end))assert(k>=first&&k<stop);
    first=stop;base=end;
  }
  assert.equal(first,model.n);assert.equal(base,model.faces.length);
  const skeleton=model.skeleton;
  assert.equal(skeleton.bones.length,158);
  for(let i=0;i<model.n*4;i+=4){
    let sum=0;
    for(let j=i;j<i+4;j++){
      assert(skeleton.joints[j]<158);
      sum+=skeleton.weights[j];
    }
    assert(Math.abs(sum-1)<1.e-6);
  }
  const expressions=['Smile','Smirk','Focus','Concern','Surprise'];
  assert.deepEqual(Object.keys(model.faceRig.shapes),expressions);
  const original=model.v.slice();
  for(const name of expressions){
    model.express(name);
    const peak=model.v.slice(0,ix[0]*13);
    assert(peak.every(Number.isFinite)&&peak.some((x,i)=>Math.abs(x-original[i])>3));
    model.express(name,.5);
    assert(peak.every((x,i)=>i%13>2||Math.abs(model.v[i]-(x+original[i])/2)<.0001));
    assert.deepEqual(model.v.subarray(13*ix[0]),original.subarray(13*ix[0]));
    model.express('Neutral');
    assert.deepEqual(model.v,original);
  }
  for(const id of [4,5,6]){
    for(const side of skeleton.side){
      for(const [digit,chain] of Object.entries(side.digits)){
        const weights=[0,0];
        for(let i=ix[id*2-2]*4;i<ix[id*2]*4;i++){
          const j=chain.indexOf(skeleton.joints[i]);
          if(j>=0)weights[j]+=skeleton.weights[i];
        }
        assert(weights.every(v=>v>35),'Unbound '+digit+' in costume '+id);
      }
    }
  }
  let n=0;
  for(const cape of [false,true])
  for(let h=-1;h<3;h++)for(let t=0;t<3;t++)for(let b=0;b<3;b++)for(let k=0;k<3;k++)for(let w=0;w<3;w++){
    model.cape=cape;model.equip([h,t,b,k],w);
    const objects=[0,15,7,...(h===-1?[]:[h+1]),t+4,b+8,k+11,...(w?[14]:[]),...(cape?[16]:[])];
    assert.deepEqual(model.drawRanges,objects.map(i=>[i?ix[2*i-2]:0,ix[2*i]]));
    assert.equal(model.faces.length,objects.reduce((acc,i)=>acc+ix[2*i+1]-(i?ix[2*i-1]:0),0));n++;
  }
  model.cape=false;
  const before=model.v.slice(model.rigStart,model.rigEnd);
  for(const t of [.18,.38,.52,.94,1]){
    model.unzip(t);
    assert(model.v.subarray(model.rigStart,model.rigEnd).every(Number.isFinite));
  }
  let pullCount=0;
  for(let i=0;i<before.length;i+=13)if(model.original[i+12]===3){
    assert(Math.abs(model.v[model.rigStart+i+1]-before[i+1]-176)<.001);pullCount++;
  }
  assert(pullCount>0);
  model.unzip(0);
  assert(before.every((x,i)=>Math.abs(x-model.v[model.rigStart+i])<.0001));
  // The body, three tops and all hardware follow the same reversible size dial.
  const neutral=model.v.slice();
  function depth(id,minY=675,maxY=795){
    let max=-Infinity;
    for(let i=13*ix[id*2-2];i<13*ix[id*2];i+=13)
      if(model.v[i+1]>=minY&&model.v[i+1]<=maxY)max=Math.max(max,model.v[i+2]);
    return max;
  }
  let previous=Array(4).fill(0);
  for(const size of [0,25,50,75,100]){
    model.setBust(size);
    const lengths=[4,5,6,7].map(k=>depth(k));
    assert(lengths.every((z,index)=>z>previous[index]+1));
    assert(model.v.every(Number.isFinite));
    for(const [start,end] of [[0,13*model.upperStart],[13*model.upperEnd,model.v.length]])
      assert(model.v.subarray(start,end).every((v,i)=>v===neutral[start+i]));
    previous=lengths;
  }
  model.setBust(50);
  assert.deepEqual(model.v,neutral);
  model.setBust(83);model.unzip(1);
  const open=model.v.slice(model.rigStart,model.rigEnd);
  model.unzip(0);model.setBust(50);model.unzip(1);model.setBust(83);
  assert.deepEqual(model.v.slice(model.rigStart,model.rigEnd),open);
  const look=[2,1,2,1];
  model.equip(look,1);model.unzip(1);
  model.express('Smirk',.74);
  const file=Buffer.from(glb(model,read('atelier.jpg'),look,.11));
  assert.equal(file.toString('ascii',0,4),'glTF');assert.equal(file.readUInt32LE(8),file.length);
  const j=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
  assert.equal(j.meshes.length,8);assert.deepEqual(j.scenes[0].extras.outfit,look);
  assert.equal(j.scenes[0].extras.bustSize,83);
  const mesh=name=>j.meshes.find(m=>m.name===name);
  assert(mesh('Face')&&mesh('Hair')&&mesh('Torso'));
  assert.deepEqual(mesh('Face').extras.targetNames,expressions);
  assert.deepEqual(mesh('Face').weights,[0,.74,0,0,0]);
  const face=mesh('Face').primitives[0];
  for(const shape of face.targets){
    for(const key of ['POSITION','NORMAL'])assert.equal(j.accessors[shape[key]].count,j.accessors[face.attributes.POSITION].count);
  }
  assert.equal(j.materials.length,10);
  assert(j.meshes.some(m=>m.primitives.length>1));
  for(const m of j.meshes)for(const p of m.primitives){
    assert(j.materials[p.material]);assert.equal(j.accessors[p.indices].count%3,0);
    assert.equal(p.targets?.length,m.weights?.length);
  }
  assert(model.surface.every(k=>k<10));
  const pos=j.accessors[mesh('Nightfall jacket').primitives[0].attributes.POSITION];
  const off=28+file.readUInt32LE(12)+j.bufferViews[pos.bufferView].byteOffset;
  let max=-Infinity;
  for(let i=0;i<pos.count;i++){
    const y=1874-file.readFloatLE(off+i*12+4)/.0011;
    if(y>675&&y<795)max=Math.max(max,file.readFloatLE(off+i*12+8));
  }
  assert(Math.abs(max-depth(5)*.0011)<1.e-5);
  assert.equal(j.skins[0].joints.length,158);
  assert(!j.animations);
  for(const mesh of j.meshes){
    const attrs=mesh.primitives[0].attributes;
    for(const key of ['JOINTS_0','WEIGHTS_0'])assert.equal(j.accessors[attrs[key]].count,j.accessors[attrs.POSITION].count);
  }
  const Rig=skeleton.constructor;
  const zero=new Rig(),full=new Rig(),slow=new Rig();
  zero.wind=0;full.wind=100;slow.wind=100;
  for(const name of Object.keys(Rig.poses)){
    for(const rig of [zero,full,slow]){
      rig.settings={...Rig.poses[name]};
      rig.reset();
    }
    for(let i=0;i<480;i++){
      full.advance(1/60,true);zero.advance(1/60,true);
      if(i%2===1)slow.advance(1/30,true);
    }
    assert(full.palette.every(Number.isFinite));
    assert.deepEqual(full.palette,slow.palette);
    for(let g=0;g<3;g++){
      const a=full.grids[g].segments,b=zero.grids[g].segments;
      assert(a.some((l,k)=>Math.abs(l.z-b[k].z)+Math.abs(l.x-b[k].x)>.01));
    }
  }
  model.playing=model.cape=true;
  skeleton.settings={...Rig.poses.Wave};
  skeleton.reset();skeleton.advance(.1,true);
  model.equip(look,1);
  const clip=Buffer.from(glb(model,read('atelier.jpg'),look,.45));
  const len=clip.readUInt32LE(12),doc=JSON.parse(clip.toString('utf8',20,20+len));
  const anim=doc.animations[0];
  assert(doc.meshes.some(m=>m.name==='Cape'));
  assert(anim.channels.length>100);
  assert.equal(doc.meshes.find(m=>m.name==='Face').weights[1],.74);
  assert.equal(doc.scenes[0].extras.expression,'Smirk');
  for(const sampler of anim.samplers){
    const data=doc.accessors[sampler.output],bv=doc.bufferViews[data.bufferView];
    assert.equal(data.count,193);
    const offset=28+len+bv.byteOffset;
    for(let n=0;n<bv.byteLength/193;n+=4)assert.equal(clip.readFloatLE(offset+n),clip.readFloatLE(offset+n+192*bv.byteLength/193));
  }
  console.log('Verified offline assets, 17 meshes, five editable expressions, individual finger weights, '+n+' wardrobe states, sizing, zipper, 158 bones, frame-rate independence, wind response, static GLB and animated GLB with loop closure.');
}
test().catch(e=>{console.error(e);process.exitCode=1});
