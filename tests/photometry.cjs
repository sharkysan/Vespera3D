// Serialize the actual interleaved viewer buffers for a GLES 3.0 test render.
const fs=require('node:fs'),{create}=require('./dress.cjs');
const args=process.argv.slice(2);
create(args[3]==='Elise'||args[3]==='Sienna'||args[3]==='Multiview'||args[2]==='Chignon').then(async ({model:m})=>{
 const path=args[0]+'/';
 const put=(name,arr)=>fs.writeFileSync(path+name, Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength));
 m.setFace(args[3]||'Portrait');m.setWig(args[2]||'Silk');
 const change=(outfit)=>{m.equip(outfit,0)};
 if(!args[1])change([-1,1,1,1]);else if(args[1].includes(','))change(args[1].split(',').map(Number));else m.wear(Number(args[1]));
 m.express(args[4]||'Neutral',.73);
 if(args[5]){m.skeleton.settings={...m.skeleton.constructor.poses[args[5]]};m.skeleton.reset()}
 m.unzip(+args[6]||0);
 if(args[8])m.setJaw(+args[8]);
 put('diffusion',require('../wardrobe/humanoit.js').map());
 put('atlas',m.image.getContext('2d').getImageData(0,0,3648,4096).data);
 for (let [key,val] of Object.entries({ink:m.ink,occlusion:m.occlusion,pal:m.palette,idx:m.faces,joints:m.skeleton.joints,weights:m.skeleton.weights}))put(key,val);
 const capture=(i='')=>{put('v'+i,m.v);put('bones'+i,m.skeleton.palette)};
 capture();
 if(args[7]){
  for(let i=0;i<192;i++)m.skeleton.advance(1/24,true);
  for(let i=0;i<+args[7];i++){
   // Use the selected expression and the viewer’s live motion weights.
   m.skeleton.advance(1/24,true);m.animateEyes(m.skeleton.time);
   put('face'+i,m.v.subarray(0,13*m.ranges[0]));put('bones'+i,m.skeleton.palette);
  }
 }
})
